import { EmployeeStatus, PayRunStatus } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { writeAuditLog } from "@/lib/audit";
import { requestMeta } from "@/lib/auth/session";
import { mockGrossPreview, mockStatutoryPreview } from "@/lib/payroll/mock-calc";
import {
  salarySliceForFrequency,
  standardHoursForFrequency,
  suggestPeriodDates,
} from "@/lib/payroll/pay-period-dates";
import { isEditablePayRunStatus, toDomainPayRunStatus } from "@/lib/payroll/status";
import {
  approvePayRun,
  getOrCreateCurrentPayRun,
  serializePayRunContext,
  serializePayrollItem,
  submitForReview,
  validatePayRunInternal,
  validatePeriodOverlap,
} from "@/lib/payroll/workflow";
import {
  clampWizardStep,
  parseWizardState,
  type PayrollWizardState,
} from "@/lib/payroll/wizard-state";
import { remittanceDueDate, remittanceRuleLabelKey } from "@/lib/payroll/remittance-due";
import {
  addCurrentPeriodToYtd,
  estimateYtdForEmployees,
} from "@/lib/payroll/ytd-estimates";
import { isPayrollFrequency } from "@/lib/payroll-options";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  step: z.number().int().min(1).max(5).optional(),
  payGroupId: z.string().trim().min(1).max(40).optional().nullable(),
  payFrequency: z.string().optional(),
  selectedEmployeeIds: z.array(z.string()).optional(),
  excludedEmployeeIds: z.array(z.string()).optional(),
  /** Persist progress without advancing UI. */
  saveOnly: z.boolean().optional(),
});

const postSchema = z.object({
  action: z.enum([
    "advance",
    "back",
    "submit_review",
    "approve",
    "save",
    "request_changes",
  ]),
  step: z.number().int().min(1).max(5).optional(),
  /** Explicit destination when navigating backward (e.g. jump to pay group). */
  toStep: z.number().int().min(1).max(5).optional(),
  payGroupId: z.string().trim().min(1).max(40).optional().nullable(),
  payFrequency: z.string().optional(),
  selectedEmployeeIds: z.array(z.string()).optional(),
  excludedEmployeeIds: z.array(z.string()).optional(),
  note: z.string().trim().max(2000).optional(),
  expectedVersion: z.number().int().optional().nullable(),
});

async function loadPayGroups(companyId: string) {
  return prisma.payGroup.findMany({
    where: { companyId },
    orderBy: { name: "asc" },
    include: { _count: { select: { employees: true } } },
  });
}

async function resolvePayGroup(
  companyId: string,
  payGroupId: string | null | undefined,
) {
  if (!payGroupId) return null;
  return prisma.payGroup.findFirst({
    where: { id: payGroupId, companyId },
  });
}

async function loadEmployees(companyId: string, payGroupId: string | null) {
  if (!payGroupId) return [];
  return prisma.employee.findMany({
    where: {
      companyId,
      payGroupId,
      status: EmployeeStatus.ACTIVE,
      payrollActive: true,
      isDraft: false,
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      payType: true,
      hourlyRate: true,
      salaryAmount: true,
      perMileRate: true,
      pieceRate: true,
      defaultRegularHours: true,
      overtimeMultiplier: true,
      paymentMethod: true,
      payGroupId: true,
    },
  });
}

/** Workforce people who look like they belong in payroll, with why they're out of this run. */
async function loadPayrollEligibility(companyId: string, payGroupId: string | null) {
  const { buildEmployeeMissingChecklist } = await import(
    "@/lib/employees/missing-checklist"
  );
  const people = await prisma.employee.findMany({
    where: {
      companyId,
      status: { notIn: [EmployeeStatus.TERMINATED, EmployeeStatus.INACTIVE] },
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    include: {
      payGroup: { select: { id: true, name: true } },
      banking: true,
      taxProfile: true,
    },
  });

  const included: Array<{ id: string; name: string }> = [];
  const excluded: Array<{
    id: string;
    name: string;
    reason: "draft" | "missing_pay_group" | "other_pay_group" | "payroll_inactive" | "not_active";
    payGroupName?: string | null;
    missingChecklist: ReturnType<typeof buildEmployeeMissingChecklist>;
  }> = [];

  for (const e of people) {
    const name = `${e.firstName} ${e.lastName}`;
    const missingChecklist = buildEmployeeMissingChecklist({
      id: e.id,
      isDraft: e.isDraft,
      status: e.isDraft ? "DRAFT" : e.status,
      payGroupId: e.payGroupId,
      hireDate: e.hireDate,
      positionTitle: e.positionTitle,
      payType: e.payType,
      hourlyRate: e.hourlyRate != null ? Number(e.hourlyRate) : null,
      salaryAmount: e.salaryAmount != null ? Number(e.salaryAmount) : null,
      commissionRate: e.commissionRate != null ? Number(e.commissionRate) : null,
      perMileRate: e.perMileRate != null ? Number(e.perMileRate) : null,
      pieceRate: e.pieceRate != null ? Number(e.pieceRate) : null,
      sinLast3: e.sinLast3,
      sinCiphertext: e.sinCiphertext,
      vacationPercent: e.vacationPercent != null ? Number(e.vacationPercent) : null,
      vacationPayMethod: e.vacationPayMethod,
      banking: e.banking,
      taxProfile: e.taxProfile,
    });

    if (e.isDraft || e.status === EmployeeStatus.DRAFT) {
      excluded.push({ id: e.id, name, reason: "draft", missingChecklist });
      continue;
    }
    if (!e.payrollActive) {
      excluded.push({ id: e.id, name, reason: "payroll_inactive", missingChecklist });
      continue;
    }
    if (e.status !== EmployeeStatus.ACTIVE) {
      excluded.push({ id: e.id, name, reason: "not_active", missingChecklist });
      continue;
    }
    if (!e.payGroupId) {
      excluded.push({ id: e.id, name, reason: "missing_pay_group", missingChecklist });
      continue;
    }
    if (payGroupId && e.payGroupId !== payGroupId) {
      excluded.push({
        id: e.id,
        name,
        reason: "other_pay_group",
        payGroupName: e.payGroup?.name ?? null,
        missingChecklist,
      });
      continue;
    }
    if (payGroupId) {
      included.push({ id: e.id, name });
    }
  }

  return {
    includedCount: included.length,
    activeCount: included.length + excluded.length,
    excluded,
  };
}

async function syncSelectedEmployees(
  payRunId: string,
  companyId: string,
  selectedIds: string[],
  frequency: PayrollWizardState["payFrequency"],
  payGroupId: string | null,
) {
  if (!payGroupId) {
    const existing = await prisma.payrollItem.findMany({
      where: { payRunId },
      select: { id: true },
    });
    if (existing.length) {
      await prisma.payrollItem.deleteMany({
        where: { id: { in: existing.map((i) => i.id) } },
      });
    }
    await prisma.payRun.update({
      where: { id: payRunId },
      data: { employeeCount: 0 },
    });
    return [] as string[];
  }

  const employees = await prisma.employee.findMany({
    where: {
      companyId,
      payGroupId,
      id: { in: selectedIds },
      status: EmployeeStatus.ACTIVE,
      payrollActive: true,
      isDraft: false,
    },
  });
  const allowed = new Set(employees.map((e) => e.id));
  const selected = selectedIds.filter((id) => allowed.has(id));

  const existing = await prisma.payrollItem.findMany({
    where: { payRunId },
    select: { id: true, employeeId: true },
  });
  const existingByEmployee = new Map(existing.map((i) => [i.employeeId, i.id]));

  const toDelete = existing.filter((i) => !selected.includes(i.employeeId)).map((i) => i.id);
  if (toDelete.length) {
    await prisma.payrollItem.deleteMany({ where: { id: { in: toDelete } } });
  }

  for (const emp of employees) {
    const hours =
      emp.defaultRegularHours != null
        ? Number(emp.defaultRegularHours)
        : standardHoursForFrequency(frequency);
    const salaryPeriodAmount =
      emp.payType === "SALARY"
        ? salarySliceForFrequency(Number(emp.salaryAmount ?? 0), frequency)
        : null;
    const hourlyRate = emp.hourlyRate != null ? Number(emp.hourlyRate) : null;
    const existingId = existingByEmployee.get(emp.id);

    // Always refresh compensation rates from the employee record so Enter Pay
    // matches the Compensation tab (fixes stale PayrollItem.hourlyRate = 0).
    if (existingId) {
      await prisma.payrollItem.update({
        where: { id: existingId },
        data: {
          payType: emp.payType,
          hourlyRate,
          salaryAmount: emp.salaryAmount,
          pieceRate: emp.pieceRate,
          salaryPeriodAmount:
            emp.payType === "SALARY" ? salaryPeriodAmount : null,
          // Clear stray commission leftovers on non-commission employees.
          ...(emp.payType === "COMMISSION" ? {} : { commissionAmount: 0 }),
        },
      });
      continue;
    }

    const grossPreview = mockGrossPreview({
      payType: emp.payType,
      hourlyRate: hourlyRate ?? 0,
      salaryAmount: emp.salaryAmount ? Number(emp.salaryAmount) : 0,
      perMileRate: emp.perMileRate ? Number(emp.perMileRate) : null,
      pieceRate: emp.pieceRate ? Number(emp.pieceRate) : 0,
      regularHours: emp.payType === "HOURLY" ? hours : 0,
      salaryPeriodAmount,
      overtimeMultiplier: emp.overtimeMultiplier ? Number(emp.overtimeMultiplier) : 1.5,
    });

    await prisma.payrollItem.create({
      data: {
        payRunId,
        employeeId: emp.id,
        payType: emp.payType,
        hourlyRate,
        salaryAmount: emp.salaryAmount,
        pieceRate: emp.pieceRate,
        regularHours: emp.payType === "HOURLY" ? hours : 0,
        salaryPeriodAmount,
        commissionAmount: 0,
        grossPreview,
      },
    });
  }

  await prisma.payRun.update({
    where: { id: payRunId },
    data: { employeeCount: selected.length },
  });

  return selected;
}

async function applyFrequencyAndPeriod(
  companyId: string,
  payPeriodId: string,
  payRunEditable: boolean,
  frequency: PayrollWizardState["payFrequency"],
): Promise<{ error: string } | null> {
  await prisma.companyPayrollFoundation.upsert({
    where: { companyId },
    create: { companyId, payrollFrequency: frequency },
    update: { payrollFrequency: frequency },
  });

  if (!payRunEditable) return null;

  const dates = suggestPeriodDates(frequency);
  const noOverlap = await validatePeriodOverlap(
    companyId,
    payPeriodId,
    dates.start,
    dates.end,
  );
  // Keep the existing open period dates when suggested dates collide with history.
  // Pay-group selection should still succeed so the wizard can continue.
  if (!noOverlap) {
    return null;
  }

  await prisma.payPeriod.update({
    where: { id: payPeriodId },
    data: {
      startDate: dates.start,
      endDate: dates.end,
      payDate: dates.payDate,
      label: dates.label,
    },
  });
  return null;
}

async function buildWizardPayload(companyId: string) {
  const { payRun } = await getOrCreateCurrentPayRun(companyId);
  const foundation = await prisma.companyPayrollFoundation.findUnique({
    where: { companyId },
    select: { payrollFrequency: true, remitterType: true },
  });
  const fallbackFreq =
    foundation?.payrollFrequency && isPayrollFrequency(foundation.payrollFrequency)
      ? foundation.payrollFrequency
      : "BIWEEKLY";

  const payGroups = await loadPayGroups(companyId);
  const wizardState = parseWizardState(payRun.wizardState, fallbackFreq);
  if (!wizardState.payFrequency) wizardState.payFrequency = fallbackFreq;

  // Drop stale pay group ids (deleted groups) so the UI prompts a fresh choice.
  if (
    wizardState.payGroupId &&
    !payGroups.some((g) => g.id === wizardState.payGroupId)
  ) {
    wizardState.payGroupId = null;
    wizardState.selectedEmployeeIds = [];
    wizardState.excludedEmployeeIds = [];
  }

  const selectedGroup = wizardState.payGroupId
    ? payGroups.find((g) => g.id === wizardState.payGroupId) || null
    : null;
  if (selectedGroup && isPayrollFrequency(selectedGroup.frequency)) {
    wizardState.payFrequency = selectedGroup.frequency;
  }

  const employees = await loadEmployees(companyId, wizardState.payGroupId);
  const eligibility = await loadPayrollEligibility(companyId, wizardState.payGroupId);
  const employeeIdSet = new Set(employees.map((e) => e.id));
  const items = await prisma.payrollItem.findMany({
    where: { payRunId: payRun.id },
    include: {
      employee: {
        include: {
          vacationBalances: { orderBy: { calendarYear: "desc" }, take: 2 },
        },
      },
    },
    orderBy: { employee: { lastName: "asc" } },
  });
  // Only surface items for the selected pay group.
  const groupItems = items.filter((i) => employeeIdSet.has(i.employeeId));

  const selectedIds = (
    wizardState.selectedEmployeeIds.length > 0
      ? wizardState.selectedEmployeeIds
      : groupItems.length > 0
        ? groupItems.map((i) => i.employeeId)
        : employees.map((e) => e.id)
  ).filter((id) => employeeIdSet.has(id));
  const excludedIds = wizardState.excludedEmployeeIds.filter((id) => selectedIds.includes(id));
  const includedItems = groupItems.filter((i) => !excludedIds.includes(i.employeeId));

  const domain = toDomainPayRunStatus(payRun.status);
  const locked =
    domain.status === "COMPLETED" ||
    domain.status === "VOIDED" ||
    domain.status === "REVERSED" ||
    (!isEditablePayRunStatus(payRun.status) && domain.status !== "REVIEW");
  // REVIEW can still browse wizard steps; editing reopens via "back".
  const maxReached =
    domain.status === "COMPLETED" || domain.status === "VOIDED"
      ? 5
      : Math.max(wizardState.maxReachedStep, domain.status === "REVIEW" ? 4 : 1);
  const step = clampWizardStep(payRun.wizardStep ?? 1, maxReached, domain.status === "COMPLETED");

  const totals = includedItems.reduce(
    (acc, item) => {
      const gross = item.grossPreview ? Number(item.grossPreview) : 0;
      const statutory = mockStatutoryPreview(gross);
      acc.gross += statutory.grossPay;
      acc.cpp += statutory.cpp;
      acc.ei += statutory.ei;
      acc.tax += statutory.tax;
      acc.net += statutory.netPay;
      acc.employerCost += statutory.employerCost;
      return acc;
    },
    { gross: 0, cpp: 0, ei: 0, tax: 0, net: 0, employerCost: 0 },
  );

  const remittanceAmount =
    totals.cpp * 2 + totals.ei * 2.4 + totals.tax;
  const remitterType = foundation?.remitterType || "REGULAR";
  const dueDate = remittanceDueDate(payRun.payPeriod.payDate, remitterType);

  const validation = await validatePayRunInternal(payRun.id, companyId, {
    employeeIds: selectedIds.filter((id) => !excludedIds.includes(id)),
  });

  const calendarYear = payRun.payPeriod.payDate.getFullYear();
  const priorYtd = await estimateYtdForEmployees({
    companyId,
    employeeIds: groupItems.map((item) => item.employeeId),
    calendarYear,
    excludePayRunId: payRun.id,
  });
  const ytdByEmployeeId: Record<
    string,
    { grossPay: number; cpp: number; ei: number; tax: number; netPay: number; calendarYear: number }
  > = {};
  for (const item of groupItems) {
    const gross = Number(item.grossPreview || 0);
    const statutory = mockStatutoryPreview(gross);
    const deductions = Number(item.deductionAmount || 0);
    const net = Math.max(0, statutory.netPay - deductions);
    const prior = priorYtd.get(item.employeeId) || {
      grossPay: 0,
      cpp: 0,
      ei: 0,
      tax: 0,
      netPay: 0,
      calendarYear,
    };
    ytdByEmployeeId[item.employeeId] = addCurrentPeriodToYtd(prior, {
      gross,
      cpp: statutory.cpp,
      ei: statutory.ei,
      tax: statutory.tax,
      net,
    });
  }

  return {
    payRun: serializePayRunContext({
      ...payRun,
      wizardStep: step,
      wizardState: {
        ...wizardState,
        selectedEmployeeIds: selectedIds,
        excludedEmployeeIds: excludedIds,
      },
    }),
    wizard: {
      step,
      maxReachedStep: maxReached,
      payGroupId: wizardState.payGroupId,
      payFrequency: wizardState.payFrequency,
      selectedEmployeeIds: selectedIds,
      excludedEmployeeIds: excludedIds,
      changeRequestNote: wizardState.changeRequestNote ?? null,
      locked,
    },
    payGroups: payGroups.map((g) => ({
      id: g.id,
      name: g.name,
      frequency: g.frequency,
      employeeCount: g._count.employees,
    })),
    remittance: {
      remitterType,
      ruleKey: remittanceRuleLabelKey(remitterType),
      dueDate: dueDate.toISOString(),
      amount: remittanceAmount,
      estimateOnly: true,
    },
    employees: employees.map((e) => ({
      id: e.id,
      name: `${e.firstName} ${e.lastName}`,
      payType: e.payType,
      hourlyRate: e.hourlyRate != null ? Number(e.hourlyRate) : null,
      salaryAmount: e.salaryAmount != null ? Number(e.salaryAmount) : null,
      defaultRegularHours: e.defaultRegularHours != null ? Number(e.defaultRegularHours) : null,
      paymentMethod: e.paymentMethod,
      payGroupId: e.payGroupId,
    })),
    eligibility,
    items: groupItems.map(serializePayrollItem),
    ytdByEmployeeId,
    totals: {
      ...totals,
      employeeCount: includedItems.length,
      estimateOnly: true,
    },
    warnings: validation.warnings,
    errors: validation.errors,
    validationOk: validation.ok,
  };
}

/** Apply a company pay group selection: frequency defaults + employee scope reset. */
async function applyPayGroupSelection(
  companyId: string,
  payPeriodId: string,
  payRunId: string,
  payRunEditable: boolean,
  state: PayrollWizardState,
  payGroupId: string,
): Promise<{ error: string } | null> {
  const group = await resolvePayGroup(companyId, payGroupId);
  if (!group) return { error: "Select a valid pay group." };
  if (!isPayrollFrequency(group.frequency)) {
    return { error: "This pay group has an invalid frequency. Fix it under Company → Pay groups." };
  }

  const previousGroupId = state.payGroupId;
  state.payGroupId = group.id;
  state.payFrequency = group.frequency;

  const periodError = await applyFrequencyAndPeriod(
    companyId,
    payPeriodId,
    payRunEditable,
    state.payFrequency,
  );
  if (periodError) return periodError;

  // When the pay group changes, reset selection to everyone in that group.
  if (previousGroupId !== group.id || state.selectedEmployeeIds.length === 0) {
    const inGroup = await loadEmployees(companyId, group.id);
    state.selectedEmployeeIds = inGroup.map((e) => e.id);
    state.excludedEmployeeIds = [];
    if (payRunEditable) {
      state.selectedEmployeeIds = await syncSelectedEmployees(
        payRunId,
        companyId,
        state.selectedEmployeeIds,
        state.payFrequency,
        state.payGroupId,
      );
    }
  }

  return null;
}

async function persistWizard(
  payRunId: string,
  step: number,
  state: PayrollWizardState,
) {
  return prisma.payRun.update({
    where: { id: payRunId },
    data: {
      wizardStep: step,
      wizardState: state,
    },
    include: { payPeriod: true },
  });
}

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "payroll.view");
  if (viewError) return viewError;

  const payload = await buildWizardPayload(ctx!.activeCompany.id);
  return jsonOk(payload);
}

export async function PATCH(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const enterError = requirePermission(ctx!, "payroll.enter");
  if (enterError) return enterError;

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid wizard data.");

  const companyId = ctx!.activeCompany.id;
  const { payPeriod, payRun } = await getOrCreateCurrentPayRun(companyId);
  if (!isEditablePayRunStatus(payRun.status) && parsed.data.step !== 5) {
    return jsonError("This payroll is locked.", 400);
  }

  const foundation = await prisma.companyPayrollFoundation.findUnique({
    where: { companyId },
    select: { payrollFrequency: true },
  });
  const fallback =
    foundation?.payrollFrequency && isPayrollFrequency(foundation.payrollFrequency)
      ? foundation.payrollFrequency
      : "BIWEEKLY";
  const state = parseWizardState(payRun.wizardState, fallback);
  const editable = isEditablePayRunStatus(payRun.status);

  if (parsed.data.payGroupId !== undefined) {
    if (!parsed.data.payGroupId) {
      return jsonError("Select a pay group to continue.");
    }
    const groupError = await applyPayGroupSelection(
      companyId,
      payPeriod.id,
      payRun.id,
      editable,
      state,
      parsed.data.payGroupId,
    );
    if (groupError) return jsonError(groupError.error);
  } else if (parsed.data.payFrequency) {
    // Frequency alone is not a pay-group selector; ignore bare frequency changes
    // unless a pay group is already chosen (period tweaks stay on #2).
    if (!state.payGroupId) {
      return jsonError("Select a pay group before continuing.");
    }
  }

  if (parsed.data.selectedEmployeeIds) {
    if (!editable) {
      return jsonError("Cannot change employees on a locked payroll.", 400);
    }
    if (!state.payGroupId) {
      if (parsed.data.selectedEmployeeIds.length > 0) {
        return jsonError("Select a pay group before choosing employees.");
      }
      state.selectedEmployeeIds = [];
    } else {
      state.selectedEmployeeIds = await syncSelectedEmployees(
        payRun.id,
        companyId,
        parsed.data.selectedEmployeeIds,
        state.payFrequency,
        state.payGroupId,
      );
    }
  }

  if (parsed.data.excludedEmployeeIds) {
    state.excludedEmployeeIds = [...new Set(parsed.data.excludedEmployeeIds)];
  }

  const nextStep = parsed.data.step ?? payRun.wizardStep ?? 1;
  state.maxReachedStep = Math.max(state.maxReachedStep, nextStep);
  await persistWizard(payRun.id, nextStep, state);

  const meta = requestMeta(request);
  await recordActivity({
    organizationId: ctx!.organization?.id,
    companyId,
    actorUserId: ctx!.user.id,
    entityType: "PayRun",
    entityId: payRun.id,
    action: "payroll.wizard_saved",
    summary: `Payroll wizard saved at step ${nextStep}`,
  });
  await writeAuditLog({
    action: "payroll.wizard_saved",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId,
    entityType: "PayRun",
    entityId: payRun.id,
    metadata: {
      step: nextStep,
      saveOnly: Boolean(parsed.data.saveOnly),
      payGroupId: state.payGroupId,
    },
    ...meta,
  });

  return jsonOk(await buildWizardPayload(companyId));
}

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const body = await request.json().catch(() => null);
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid wizard action.");

  const companyId = ctx!.activeCompany.id;
  const { payPeriod, payRun } = await getOrCreateCurrentPayRun(companyId);
  const foundation = await prisma.companyPayrollFoundation.findUnique({
    where: { companyId },
    select: { payrollFrequency: true },
  });
  const fallback =
    foundation?.payrollFrequency && isPayrollFrequency(foundation.payrollFrequency)
      ? foundation.payrollFrequency
      : "BIWEEKLY";
  let state = parseWizardState(payRun.wizardState, fallback);
  let step = payRun.wizardStep ?? 1;

  if (parsed.data.action === "approve") {
    const approveError = requirePermission(ctx!, "payroll.approve");
    if (approveError) return approveError;

    if (payRun.status !== PayRunStatus.REVIEW) {
      const submitted = await submitForReview(payRun.id, companyId);
      if (!submitted.ok) {
        return jsonError(submitted.errors[0]?.message || "Unable to submit payroll.", 400, {
          errors: submitted.errors,
          warnings: submitted.warnings,
        });
      }
    }

    const result = await approvePayRun(payRun.id, companyId, {
      approvedByUserId: ctx!.user.id,
      expectedVersion: parsed.data.expectedVersion,
    });
    if (result && "conflict" in result && result.conflict) {
      return jsonError("Payroll changed — refresh and try again.", 409);
    }
    if (!result) return jsonError("Unable to approve payroll.", 400);

    state.maxReachedStep = 5;
    await persistWizard(payRun.id, 5, state);
    const meta = requestMeta(request);
    await recordActivity({
      summary: "Payroll approved",
      action: "payroll.approved",
      actorUserId: ctx!.user.id,
      organizationId: ctx!.organization?.id,
      companyId,
      entityType: "PayRun",
      entityId: payRun.id,
      ...meta,
    });
    await writeAuditLog({
      action: "payroll.approved",
      actorUserId: ctx!.user.id,
      organizationId: ctx!.organization?.id,
      companyId,
      entityType: "PayRun",
      entityId: payRun.id,
      metadata: { step: 5 },
      ...meta,
    });
    return jsonOk({
      ...(await buildWizardPayload(companyId)),
      finished: true,
    });
  }

  if (parsed.data.action === "request_changes") {
    const approveError = requirePermission(ctx!, "payroll.approve");
    if (approveError) return approveError;
    if (payRun.status !== PayRunStatus.REVIEW) {
      return jsonError("Only a submitted payroll can be returned for changes.", 400);
    }
    const note = parsed.data.note?.trim() || "";
    state.changeRequestNote = note || "Changes requested";
    state.maxReachedStep = Math.max(state.maxReachedStep, 3);
    await prisma.payRun.update({
      where: { id: payRun.id },
      data: { status: PayRunStatus.HOURS_ENTRY },
    });
    await persistWizard(payRun.id, 3, state);
    const meta = requestMeta(request);
    await recordActivity({
      summary: `Payroll changes requested${note ? `: ${note}` : ""}`,
      action: "payroll.changes_requested",
      actorUserId: ctx!.user.id,
      organizationId: ctx!.organization?.id,
      companyId,
      entityType: "PayRun",
      entityId: payRun.id,
      ...meta,
    });
    await writeAuditLog({
      action: "payroll.changes_requested",
      actorUserId: ctx!.user.id,
      organizationId: ctx!.organization?.id,
      companyId,
      entityType: "PayRun",
      entityId: payRun.id,
      metadata: { note },
      ...meta,
    });
    return jsonOk(await buildWizardPayload(companyId));
  }

  const enterError = requirePermission(ctx!, "payroll.enter");
  if (enterError) return enterError;

  if (parsed.data.payGroupId !== undefined && parsed.data.payGroupId) {
    const groupError = await applyPayGroupSelection(
      companyId,
      payPeriod.id,
      payRun.id,
      isEditablePayRunStatus(payRun.status),
      state,
      parsed.data.payGroupId,
    );
    if (groupError) return jsonError(groupError.error);
  }

  if (parsed.data.selectedEmployeeIds) {
    if (!state.payGroupId) {
      if (parsed.data.selectedEmployeeIds.length > 0) {
        return jsonError("Select a pay group before choosing employees.");
      }
      state.selectedEmployeeIds = [];
    } else {
      state.selectedEmployeeIds = await syncSelectedEmployees(
        payRun.id,
        companyId,
        parsed.data.selectedEmployeeIds,
        state.payFrequency,
        state.payGroupId,
      );
    }
  }

  if (parsed.data.excludedEmployeeIds) {
    state.excludedEmployeeIds = [...new Set(parsed.data.excludedEmployeeIds)];
  }

  if (parsed.data.action === "back") {
    const fromStep = parsed.data.step ?? step;
    step = parsed.data.toStep ?? Math.max(1, fromStep - 1);
    if (step > fromStep) step = Math.max(1, fromStep - 1);
    if (payRun.status === PayRunStatus.REVIEW && step <= 3) {
      await prisma.payRun.update({
        where: { id: payRun.id },
        data: { status: PayRunStatus.HOURS_ENTRY },
      });
    }
    await persistWizard(payRun.id, step, state);
    return jsonOk(await buildWizardPayload(companyId));
  }

  if (parsed.data.action === "save") {
    step = parsed.data.step ?? step;
    state.maxReachedStep = Math.max(state.maxReachedStep, step);
    await persistWizard(payRun.id, step, state);
    return jsonOk(await buildWizardPayload(companyId));
  }

  if (parsed.data.action === "submit_review" || parsed.data.action === "advance") {
    const fromStep = parsed.data.step ?? step;

    if (fromStep === 1 && !state.payGroupId) {
      return jsonError("Select a pay group to continue.");
    }
    if (fromStep === 2 && state.selectedEmployeeIds.length === 0) {
      return jsonError("Select at least one employee to continue.");
    }
    if (fromStep === 3 || parsed.data.action === "submit_review") {
      const validation = await validatePayRunInternal(payRun.id, companyId, {
        employeeIds: state.selectedEmployeeIds,
      });
      if (!validation.ok && fromStep >= 3 && parsed.data.action === "advance") {
        // Allow staying on enter with errors; blocking only when leaving review path
      }
    }

    if (parsed.data.action === "submit_review") {
      const submitted = await submitForReview(payRun.id, companyId);
      if (!submitted.ok) {
        state.maxReachedStep = Math.max(state.maxReachedStep, 3);
        await persistWizard(payRun.id, 3, state);
        const payload = await buildWizardPayload(companyId);
        return jsonError(submitted.errors[0]?.message || "Fix payroll issues before review.", 400, {
          ...payload,
          errors: submitted.errors,
          warnings: submitted.warnings,
        });
      }
      state.maxReachedStep = Math.max(state.maxReachedStep, 4);
      await persistWizard(payRun.id, 4, state);
      return jsonOk(await buildWizardPayload(companyId));
    }

    if (parsed.data.action === "advance") {
      if (fromStep === 1) {
        if (!state.payGroupId) {
          return jsonError("Select a pay group to continue.");
        }
        const groupError = await applyPayGroupSelection(
          companyId,
          payPeriod.id,
          payRun.id,
          isEditablePayRunStatus(payRun.status),
          state,
          state.payGroupId,
        );
        if (groupError) return jsonError(groupError.error);
      }
      if (fromStep === 2) {
        if (!state.payGroupId) {
          return jsonError("Select a pay group to continue.");
        }
        if (state.selectedEmployeeIds.length === 0) {
          return jsonError("Select at least one employee to continue.");
        }
        state.selectedEmployeeIds = await syncSelectedEmployees(
          payRun.id,
          companyId,
          state.selectedEmployeeIds,
          state.payFrequency,
          state.payGroupId,
        );
      }
      if (fromStep === 3) {
        const validation = await validatePayRunInternal(payRun.id, companyId);
        if (!validation.ok) {
          return jsonError(validation.errors[0]?.message || "Enter pay before continuing.", 400, {
            errors: validation.errors,
            warnings: validation.warnings,
          });
        }
        // Move into review when leaving enter-pay; ignore if already there.
        if (payRun.status !== PayRunStatus.REVIEW) {
          const submitted = await submitForReview(payRun.id, companyId);
          if (!submitted.ok) {
            return jsonError(submitted.errors[0]?.message || "Unable to continue.", 400, {
              errors: submitted.errors,
              warnings: submitted.warnings,
            });
          }
        }
      }
      // Step 4 → 5 is review confirmation only (approve happens on step 5).
      if (fromStep === 4 && payRun.status !== PayRunStatus.REVIEW) {
        const submitted = await submitForReview(payRun.id, companyId);
        if (!submitted.ok) {
          return jsonError(submitted.errors[0]?.message || "Unable to continue.", 400, {
            errors: submitted.errors,
            warnings: submitted.warnings,
          });
        }
      }

      step = Math.min(5, fromStep + 1);
      state.maxReachedStep = Math.max(state.maxReachedStep, step);
      await persistWizard(payRun.id, step, state);

      const meta = requestMeta(request);
      await recordActivity({
        organizationId: ctx!.organization?.id,
        companyId,
        actorUserId: ctx!.user.id,
        entityType: "PayRun",
        entityId: payRun.id,
        action: "payroll.wizard_advanced",
        summary: `Payroll wizard advanced to step ${step}`,
      });
      await writeAuditLog({
        action: "payroll.wizard_advanced",
        actorUserId: ctx!.user.id,
        organizationId: ctx!.organization?.id,
        companyId,
        entityType: "PayRun",
        entityId: payRun.id,
        metadata: { step },
        ...meta,
      });
    }

    return jsonOk(await buildWizardPayload(companyId));
  }

  return jsonError("Unsupported action.");
}
