import {
  CompanyRole,
  EmployeeStatus,
  NotificationKind,
  PayPeriodStatus,
  PayRunStatus,
  type PayRun,
  type PayPeriod,
} from "@prisma/client";
import { mockGrossPreview } from "@/lib/payroll/mock-calc";
import { suggestPeriodDates } from "@/lib/payroll/pay-period-dates";
import { allocatePayrollNumber } from "@/lib/payroll/numbering";
import { buildApprovalSnapshot, snapshotAsJson } from "@/lib/payroll/snapshot";
import {
  customerStepFromDomain,
  isEditablePayRunStatus,
  isImmutablePayRunStatus,
  toDomainPayRunStatus,
} from "@/lib/payroll/status";
import { collectReviewWarnings } from "@/lib/payroll/warnings";
import { isPayrollFrequency, type PayrollFrequency } from "@/lib/payroll-options";
import { parseWizardState } from "@/lib/payroll/wizard-state";
import { prisma } from "@/lib/prisma";

/** Customer-facing payroll workflow: Enter Pay → Review & Approve → Complete */
export const CUSTOMER_WORKFLOW_STEPS = ["enter", "review", "complete"] as const;
export type CustomerWorkflowStep = (typeof CUSTOMER_WORKFLOW_STEPS)[number];

/** Open runs that can still be the "current" payroll (not locked). */
const OPEN_RUN_STATUSES: PayRunStatus[] = [
  PayRunStatus.DRAFT,
  PayRunStatus.HOURS_ENTRY,
  PayRunStatus.REVIEW,
];

export function customerStepFromStatus(status: PayRunStatus): CustomerWorkflowStep {
  return customerStepFromDomain(toDomainPayRunStatus(status).status);
}

/**
 * Allowed DB transitions. Domain COMPLETED is stored as FINALIZED.
 * REVIEW → FINALIZED is the approve+lock path (no fake PAID).
 */
export function canTransition(from: PayRunStatus, to: PayRunStatus): boolean {
  if (isImmutablePayRunStatus(from) && to !== PayRunStatus.VOID) {
    return false;
  }
  if (to === PayRunStatus.VOID) {
    return from !== PayRunStatus.VOID;
  }
  if (from === PayRunStatus.VOID) return false;
  if (from === PayRunStatus.REVIEW && to === PayRunStatus.FINALIZED) return true;
  if (from === PayRunStatus.REVIEW && to === PayRunStatus.HOURS_ENTRY) return true;
  const order: PayRunStatus[] = [
    PayRunStatus.DRAFT,
    PayRunStatus.HOURS_ENTRY,
    PayRunStatus.REVIEW,
    PayRunStatus.FINALIZED,
  ];
  const fromIdx = order.indexOf(from);
  const toIdx = order.indexOf(to);
  return fromIdx >= 0 && toIdx >= 0 && toIdx === fromIdx + 1;
}

export { isEditablePayRunStatus, isImmutablePayRunStatus };

async function companyPayFrequency(companyId: string): Promise<PayrollFrequency> {
  const foundation = await prisma.companyPayrollFoundation.findUnique({
    where: { companyId },
    select: { payrollFrequency: true },
  });
  const raw = foundation?.payrollFrequency;
  return raw && isPayrollFrequency(raw) ? raw : "BIWEEKLY";
}

export async function getOrCreateCurrentPayRun(companyId: string) {
  let payPeriod = await prisma.payPeriod.findFirst({
    where: { companyId, status: PayPeriodStatus.OPEN },
    orderBy: { startDate: "desc" },
  });

  if (!payPeriod) {
    const frequency = await companyPayFrequency(companyId);
    const dates = suggestPeriodDates(frequency);
    payPeriod = await prisma.payPeriod.create({
      data: {
        companyId,
        label: dates.label,
        startDate: dates.start,
        endDate: dates.end,
        payDate: dates.payDate,
        status: PayPeriodStatus.OPEN,
      },
    });
  }

  let payRun = await prisma.payRun.findFirst({
    where: {
      companyId,
      payPeriodId: payPeriod.id,
      status: { in: OPEN_RUN_STATUSES },
    },
    include: { payPeriod: true, items: { include: { employee: true } } },
  });

  if (!payRun) {
    payRun = await prisma.payRun.create({
      data: {
        companyId,
        payPeriodId: payPeriod.id,
        status: PayRunStatus.HOURS_ENTRY,
        taxYear: new Date().getFullYear(),
      },
      include: { payPeriod: true, items: { include: { employee: true } } },
    });
  }

  return { payPeriod, payRun };
}

export type ValidationIssue = {
  code: string;
  message: string;
  employeeId?: string;
  employeeName?: string;
};

export async function validatePayRunInternal(
  payRunId: string,
  companyId: string,
  options?: { employeeIds?: string[] },
) {
  const payRun = await prisma.payRun.findFirst({
    where: { id: payRunId, companyId },
    include: {
      items: { include: { employee: { include: { banking: true } } } },
    },
  });
  if (!payRun) {
    return { ok: false as const, errors: [{ code: "NOT_FOUND", message: "Pay run not found." }] };
  }

  const scopeIds = options?.employeeIds?.length
    ? new Set(options.employeeIds)
    : null;
  const scopedItems = scopeIds
    ? payRun.items.filter((item) => scopeIds.has(item.employeeId))
    : payRun.items;

  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (!scopeIds) {
    const activeCount = await prisma.employee.count({
      where: { companyId, status: EmployeeStatus.ACTIVE, payrollActive: true, isDraft: false },
    });
    if (activeCount === 0) {
      errors.push({ code: "NO_EMPLOYEES", message: "No active employees." });
    }
  }

  if (scopedItems.length === 0) {
    errors.push({
      code: "NO_ITEMS",
      message: scopeIds
        ? "No payroll items for the selected employees — enter pay first."
        : "No payroll items — enter pay first.",
    });
  }

  const hasEarnings = scopedItems.some((item) => hasItemEarnings(item));
  if (scopedItems.length > 0 && !hasEarnings) {
    errors.push({
      code: "EMPTY_EARNINGS",
      message: scopeIds
        ? "Selected employees have zero earnings."
        : "All payroll items have zero earnings.",
    });
  }

  const reviewWarnings = await collectReviewWarnings(payRunId, companyId);
  for (const w of reviewWarnings) {
    if (scopeIds && w.employeeId && !scopeIds.has(w.employeeId)) continue;
    warnings.push({
      code: w.code,
      message: w.messageKey,
      employeeId: w.employeeId,
      employeeName: w.employeeName,
    });
  }

  return { ok: errors.length === 0, errors, warnings, payRun, reviewWarnings };
}

function hasItemEarnings(item: {
  regularHours: unknown;
  overtimeHours: unknown;
  pieceUnits: unknown;
  miles: unknown;
  salaryPeriodAmount: unknown;
  bonusAmount: unknown;
  commissionAmount: unknown;
  vacationPayout: unknown;
  expenseReimbursement: unknown;
  otherIncome: unknown;
}) {
  return (
    Number(item.regularHours) > 0 ||
    Number(item.overtimeHours) > 0 ||
    Number(item.pieceUnits) > 0 ||
    Number(item.miles) > 0 ||
    Number(item.salaryPeriodAmount) > 0 ||
    Number(item.bonusAmount) > 0 ||
    Number(item.commissionAmount) > 0 ||
    Number(item.vacationPayout) > 0 ||
    Number(item.expenseReimbursement) > 0 ||
    Number(item.otherIncome) > 0
  );
}

export async function notifyMissingBanking(
  companyId: string,
  organizationId: string | null | undefined,
  warnings: ValidationIssue[],
) {
  if (warnings.length === 0) return;

  const admins = await prisma.companyMembership.findMany({
    where: { companyId, role: CompanyRole.COMPANY_ADMIN },
    select: { userId: true },
  });

  const count = warnings.length;
  for (const admin of admins) {
    await prisma.notification.create({
      data: {
        userId: admin.userId,
        organizationId: organizationId ?? undefined,
        companyId,
        kind: NotificationKind.MISSING_BANKING,
        title: "Missing employee banking",
        body: `${count} employee(s) are missing banking details for the current payroll.`,
        href: "/employees",
      },
    });
  }
}

export async function computeGrossTotals(payRunId: string, companyId: string) {
  const payRun = await prisma.payRun.findFirst({
    where: { id: payRunId, companyId },
    include: { items: { include: { employee: true } } },
  });
  if (!payRun) return null;

  let totalGross = 0;

  for (const item of payRun.items) {
    const gross =
      item.grossPreview != null
        ? Number(item.grossPreview)
        : mockGrossPreview({
            payType: item.payType ?? item.employee.payType,
            hourlyRate: item.hourlyRate ? Number(item.hourlyRate) : Number(item.employee.hourlyRate ?? 0),
            salaryAmount: item.salaryAmount
              ? Number(item.salaryAmount)
              : Number(item.employee.salaryAmount ?? 0),
            perMileRate: item.employee.perMileRate ? Number(item.employee.perMileRate) : null,
            pieceRate: item.pieceRate ? Number(item.pieceRate) : Number(item.employee.pieceRate ?? 0),
            pieceUnits: Number(item.pieceUnits),
            miles: Number(item.miles),
            salaryPeriodAmount: item.salaryPeriodAmount ? Number(item.salaryPeriodAmount) : null,
            regularHours: Number(item.regularHours),
            overtimeHours: Number(item.overtimeHours),
            vacationHours: Number(item.vacationHours),
            statHolidayHours: Number(item.statHolidayHours),
            sickHours: Number(item.sickHours),
            bonusAmount: Number(item.bonusAmount),
            commissionAmount: Number(item.commissionAmount),
            vacationPayout: Number(item.vacationPayout),
            expenseReimbursement: Number(item.expenseReimbursement),
            otherIncome: Number(item.otherIncome),
            deductionAmount: Number(item.deductionAmount),
            benefitAmount: Number(item.benefitAmount),
            overtimeMultiplier: item.employee.overtimeMultiplier
              ? Number(item.employee.overtimeMultiplier)
              : 1.5,
          });

    totalGross += gross;
    await prisma.payrollItem.update({
      where: { id: item.id },
      data: { grossPreview: gross, netPreview: null },
    });
  }

  const updated = await prisma.payRun.update({
    where: { id: payRunId },
    data: {
      totalGross,
      totalNet: null,
      employeeCount: payRun.items.length,
    },
    include: { payPeriod: true, items: { include: { employee: true } } },
  });

  return { payRun: updated, totalGross };
}

export async function submitForReview(payRunId: string, companyId: string) {
  const validation = await validatePayRunInternal(payRunId, companyId);
  if (!validation.ok) {
    return { ok: false as const, errors: validation.errors, warnings: validation.warnings };
  }

  await computeGrossTotals(payRunId, companyId);

  const payRun = await prisma.payRun.update({
    where: { id: payRunId },
    data: { status: PayRunStatus.REVIEW },
    include: { payPeriod: true, items: { include: { employee: true } } },
  });

  return { ok: true as const, payRun, warnings: validation.warnings };
}

export async function approvePayRun(
  payRunId: string,
  companyId: string,
  options?: { approvedByUserId?: string | null; expectedVersion?: number | null },
) {
  const payRun = await prisma.payRun.findFirst({
    where: { id: payRunId, companyId, status: PayRunStatus.REVIEW },
    include: { items: true, payPeriod: true },
  });
  if (!payRun) return null;
  if (
    options?.expectedVersion != null &&
    payRun.version !== options.expectedVersion
  ) {
    return { conflict: true as const };
  }
  if (!canTransition(payRun.status, PayRunStatus.FINALIZED)) {
    return null;
  }

  const now = new Date();
  const totalGross = payRun.totalGross ? Number(payRun.totalGross) : 0;
  const payrollNumber =
    payRun.payrollNumber ??
    (await allocatePayrollNumber(companyId, payRun.taxYear ?? payRun.payPeriod.payDate.getFullYear()));

  const snapshot = await buildApprovalSnapshot({
    payRunId,
    companyId,
    payrollNumber,
    approvedAt: now,
    approvedByUserId: options?.approvedByUserId ?? null,
  });

  const completed = await prisma.payRun.update({
    where: { id: payRunId, version: payRun.version },
    data: {
      status: PayRunStatus.FINALIZED,
      payrollNumber,
      approvedAt: now,
      completedAt: now,
      approvedByUserId: options?.approvedByUserId ?? null,
      snapshotJson: snapshotAsJson(snapshot),
      totalNet: null,
      employeeCount: payRun.items.length,
      version: { increment: 1 },
    },
    include: { payPeriod: true },
  });

  await prisma.payrollHistory.create({
    data: {
      payRunId,
      action: "payroll.completed",
      summary: `Payroll ${payrollNumber} approved and locked — ${payRun.items.length} employees, gross preview ${totalGross.toFixed(2)} CAD. Not a payment event.`,
    },
  });

  // Close the period so the completed run cannot be reopened as "current".
  await prisma.payPeriod.update({
    where: { id: payRun.payPeriodId },
    data: { status: PayPeriodStatus.CLOSED },
  });

  await prisma.notification.updateMany({
    where: { companyId, kind: NotificationKind.PAYROLL_DUE, readAt: null },
    data: { readAt: now },
  });

  return { payRun: completed, totalGross, snapshot, payrollNumber };
}

export async function reopenPayRunToDraft(payRunId: string, companyId: string) {
  const payRun = await prisma.payRun.findFirst({
    where: { id: payRunId, companyId, status: PayRunStatus.REVIEW },
  });
  if (!payRun) return null;

  return prisma.payRun.update({
    where: { id: payRunId },
    data: { status: PayRunStatus.HOURS_ENTRY },
    include: { payPeriod: true },
  });
}

export async function validatePeriodOverlap(
  companyId: string,
  payPeriodId: string,
  startDate: Date,
  endDate: Date,
) {
  const overlapping = await prisma.payPeriod.findFirst({
    where: {
      companyId,
      id: { not: payPeriodId },
      startDate: { lte: endDate },
      endDate: { gte: startDate },
    },
  });
  return !overlapping;
}

export function serializePayRunContext(
  payRun: PayRun & {
    payPeriod: PayPeriod;
    payrollNumber?: string | null;
    version?: number;
    wizardStep?: number;
    wizardState?: unknown;
  },
) {
  const domain = toDomainPayRunStatus(payRun.status);
  const wizard = parseWizardState(payRun.wizardState);
  return {
    id: payRun.id,
    payrollNumber: payRun.payrollNumber ?? null,
    version: payRun.version ?? 1,
    /** Product vocabulary — never HOURS_ENTRY / FINALIZED / PAID */
    status: domain.status,
    legacyMockPaid: domain.legacyMockPaid,
    locked: isImmutablePayRunStatus(payRun.status),
    kind: payRun.kind,
    step: customerStepFromStatus(payRun.status),
    wizardStep: payRun.wizardStep ?? wizard.maxReachedStep ?? 1,
    wizardState: wizard,
    updatedAt:
      "updatedAt" in payRun && payRun.updatedAt
        ? (payRun.updatedAt as Date).toISOString()
        : null,
    approvedAt: payRun.approvedAt?.toISOString() ?? null,
    completedAt:
      "completedAt" in payRun && payRun.completedAt
        ? (payRun.completedAt as Date).toISOString()
        : null,
    employeeCount: payRun.employeeCount,
    totalGross: payRun.totalGross ? Number(payRun.totalGross) : null,
    /** Net pay is not available until the statutory engine exists. */
    totalNet: null,
    grossEstimateOnly: true,
    enginePending: true,
    hasSnapshot: Boolean(
      "snapshotJson" in payRun ? (payRun as { snapshotJson?: unknown }).snapshotJson : false,
    ),
    payPeriod: {
      id: payRun.payPeriod.id,
      label: payRun.payPeriod.label,
      startDate: payRun.payPeriod.startDate.toISOString(),
      endDate: payRun.payPeriod.endDate.toISOString(),
      payDate: payRun.payPeriod.payDate.toISOString(),
      status: payRun.payPeriod.status,
    },
  };
}

export function serializePayrollItem(item: {
  id: string;
  employeeId: string;
  payType: string | null;
  hourlyRate: unknown;
  salaryAmount: unknown;
  pieceRate: unknown;
  pieceUnits: unknown;
  miles: unknown;
  salaryPeriodAmount: unknown;
  regularHours: unknown;
  overtimeHours: unknown;
  vacationHours: unknown;
  statHolidayHours: unknown;
  sickHours: unknown;
  bonusAmount: unknown;
  commissionAmount: unknown;
  vacationPayout: unknown;
  expenseReimbursement: unknown;
  otherIncome: unknown;
  deductionAmount: unknown;
  benefitAmount: unknown;
  lineItems?: unknown;
  grossPreview: unknown;
  employee: {
    firstName: string;
    lastName: string;
    payType: string;
    hourlyRate: unknown;
    salaryAmount: unknown;
    perMileRate: unknown;
    pieceRate: unknown;
    defaultRegularHours: unknown;
    overtimeMultiplier: unknown;
  };
}) {
  return {
    id: item.id,
    employeeId: item.employeeId,
    name: `${item.employee.firstName} ${item.employee.lastName}`,
    payType: item.payType ?? item.employee.payType,
    hourlyRate: item.hourlyRate ? Number(item.hourlyRate) : Number(item.employee.hourlyRate ?? 0),
    salaryAmount: item.salaryAmount
      ? Number(item.salaryAmount)
      : Number(item.employee.salaryAmount ?? 0),
    perMileRate: item.employee.perMileRate ? Number(item.employee.perMileRate) : null,
    pieceRate: item.pieceRate ? Number(item.pieceRate) : Number(item.employee.pieceRate ?? 0),
    defaultRegularHours: item.employee.defaultRegularHours
      ? Number(item.employee.defaultRegularHours)
      : null,
    overtimeMultiplier: item.employee.overtimeMultiplier
      ? Number(item.employee.overtimeMultiplier)
      : 1.5,
    regularHours: Number(item.regularHours),
    overtimeHours: Number(item.overtimeHours),
    vacationHours: Number(item.vacationHours),
    statHolidayHours: Number(item.statHolidayHours),
    sickHours: Number(item.sickHours),
    pieceUnits: Number(item.pieceUnits),
    miles: Number(item.miles),
    salaryPeriodAmount: item.salaryPeriodAmount ? Number(item.salaryPeriodAmount) : null,
    bonusAmount: Number(item.bonusAmount),
    commissionAmount: Number(item.commissionAmount),
    vacationPayout: Number(item.vacationPayout),
    expenseReimbursement: Number(item.expenseReimbursement),
    otherIncome: Number(item.otherIncome),
    deductionAmount: Number(item.deductionAmount),
    benefitAmount: Number(item.benefitAmount),
    lineItems: Array.isArray(item.lineItems) ? item.lineItems : [],
    grossPreview: item.grossPreview ? Number(item.grossPreview) : null,
  };
}
