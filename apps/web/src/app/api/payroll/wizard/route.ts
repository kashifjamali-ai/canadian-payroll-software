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
import { isPayrollFrequency } from "@/lib/payroll-options";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  step: z.number().int().min(1).max(5).optional(),
  payFrequency: z.string().optional(),
  selectedEmployeeIds: z.array(z.string()).optional(),
  /** Persist progress without advancing UI. */
  saveOnly: z.boolean().optional(),
});

const postSchema = z.object({
  action: z.enum(["advance", "back", "submit_review", "approve", "save"]),
  step: z.number().int().min(1).max(5).optional(),
  /** Explicit destination when navigating backward (e.g. jump to pay group). */
  toStep: z.number().int().min(1).max(5).optional(),
  payFrequency: z.string().optional(),
  selectedEmployeeIds: z.array(z.string()).optional(),
  expectedVersion: z.number().int().optional().nullable(),
});

async function loadEmployees(companyId: string) {
  return prisma.employee.findMany({
    where: {
      companyId,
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
    },
  });
}

async function syncSelectedEmployees(
  payRunId: string,
  companyId: string,
  selectedIds: string[],
  frequency: PayrollWizardState["payFrequency"],
) {
  const employees = await prisma.employee.findMany({
    where: {
      companyId,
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
    if (existingByEmployee.has(emp.id)) continue;
    const hours =
      emp.defaultRegularHours != null
        ? Number(emp.defaultRegularHours)
        : standardHoursForFrequency(frequency);
    const salaryPeriodAmount =
      emp.payType === "SALARY"
        ? salarySliceForFrequency(Number(emp.salaryAmount ?? 0), frequency)
        : null;
    const grossPreview = mockGrossPreview({
      payType: emp.payType,
      hourlyRate: emp.hourlyRate ? Number(emp.hourlyRate) : 0,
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
        hourlyRate: emp.hourlyRate,
        salaryAmount: emp.salaryAmount,
        pieceRate: emp.pieceRate,
        regularHours: emp.payType === "HOURLY" ? hours : 0,
        salaryPeriodAmount,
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
) {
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
    select: { payrollFrequency: true },
  });
  const fallbackFreq =
    foundation?.payrollFrequency && isPayrollFrequency(foundation.payrollFrequency)
      ? foundation.payrollFrequency
      : "BIWEEKLY";

  const wizardState = parseWizardState(payRun.wizardState, fallbackFreq);
  if (!wizardState.payFrequency) wizardState.payFrequency = fallbackFreq;

  const employees = await loadEmployees(companyId);
  const items = await prisma.payrollItem.findMany({
    where: { payRunId: payRun.id },
    include: { employee: true },
    orderBy: { employee: { lastName: "asc" } },
  });

  const selectedIds =
    wizardState.selectedEmployeeIds.length > 0
      ? wizardState.selectedEmployeeIds
      : items.length > 0
        ? items.map((i) => i.employeeId)
        : employees.map((e) => e.id);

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

  const totals = items.reduce(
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

  const validation = await validatePayRunInternal(payRun.id, companyId);

  return {
    payRun: serializePayRunContext({
      ...payRun,
      wizardStep: step,
      wizardState: { ...wizardState, selectedEmployeeIds: selectedIds },
    }),
    wizard: {
      step,
      maxReachedStep: maxReached,
      payFrequency: wizardState.payFrequency,
      selectedEmployeeIds: selectedIds,
      locked,
    },
    employees: employees.map((e) => ({
      id: e.id,
      name: `${e.firstName} ${e.lastName}`,
      payType: e.payType,
      hourlyRate: e.hourlyRate ? Number(e.hourlyRate) : null,
      salaryAmount: e.salaryAmount ? Number(e.salaryAmount) : null,
      defaultRegularHours: e.defaultRegularHours ? Number(e.defaultRegularHours) : null,
      paymentMethod: e.paymentMethod,
    })),
    items: items.map(serializePayrollItem),
    totals: {
      ...totals,
      employeeCount: items.length,
      estimateOnly: true,
    },
    warnings: validation.warnings,
    errors: validation.errors,
    validationOk: validation.ok,
  };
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

  if (parsed.data.payFrequency) {
    if (!isPayrollFrequency(parsed.data.payFrequency)) {
      return jsonError("Invalid pay frequency.");
    }
    state.payFrequency = parsed.data.payFrequency;
    const periodError = await applyFrequencyAndPeriod(
      companyId,
      payPeriod.id,
      isEditablePayRunStatus(payRun.status),
      state.payFrequency,
    );
    if (periodError) return jsonError(periodError.error);
  }

  if (parsed.data.selectedEmployeeIds) {
    if (!isEditablePayRunStatus(payRun.status)) {
      return jsonError("Cannot change employees on a locked payroll.", 400);
    }
    state.selectedEmployeeIds = await syncSelectedEmployees(
      payRun.id,
      companyId,
      parsed.data.selectedEmployeeIds,
      state.payFrequency,
    );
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
    metadata: { step: nextStep, saveOnly: Boolean(parsed.data.saveOnly) },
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
    return jsonOk({
      ...(await buildWizardPayload(companyId)),
      finished: true,
    });
  }

  const enterError = requirePermission(ctx!, "payroll.enter");
  if (enterError) return enterError;

  if (parsed.data.payFrequency) {
    if (!isPayrollFrequency(parsed.data.payFrequency)) {
      return jsonError("Invalid pay frequency.");
    }
    state.payFrequency = parsed.data.payFrequency;
    const periodError = await applyFrequencyAndPeriod(
      companyId,
      payPeriod.id,
      isEditablePayRunStatus(payRun.status),
      state.payFrequency,
    );
    if (periodError) return jsonError(periodError.error);
  }

  if (parsed.data.selectedEmployeeIds) {
    state.selectedEmployeeIds = await syncSelectedEmployees(
      payRun.id,
      companyId,
      parsed.data.selectedEmployeeIds,
      state.payFrequency,
    );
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

    if (fromStep === 1 && !state.payFrequency) {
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
        const periodError = await applyFrequencyAndPeriod(
          companyId,
          payPeriod.id,
          isEditablePayRunStatus(payRun.status),
          state.payFrequency,
        );
        if (periodError) return jsonError(periodError.error);
      }
      if (fromStep === 2) {
        if (state.selectedEmployeeIds.length === 0) {
          return jsonError("Select at least one employee to continue.");
        }
        state.selectedEmployeeIds = await syncSelectedEmployees(
          payRun.id,
          companyId,
          state.selectedEmployeeIds,
          state.payFrequency,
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
