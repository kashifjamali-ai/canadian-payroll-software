import { prisma } from "@/lib/prisma";

/** Stable field keys logged for employee change history (never raw SIN/account). */
export const EMPLOYEE_HISTORY_FIELDS = [
  "status",
  "payrollActive",
  "payType",
  "hourlyRate",
  "salaryAmount",
  "commissionRate",
  "pieceRate",
  "payGroupId",
  "vacationPercent",
  "vacationPayMethod",
  "vacationOpeningBalance",
  "vacationAccrualBasis",
  "banking.institutionNumber",
  "banking.transitNumber",
  "banking.accountNumberMasked",
  "taxProfile.federalTD1ClaimCents",
  "taxProfile.provincialTD1ClaimCents",
  "taxProfile.taxProvinceCode",
  "taxProfile.taxYear",
] as const;

export type EmployeeHistoryField = (typeof EMPLOYEE_HISTORY_FIELDS)[number];

export type EmployeeHistorySnapshot = Partial<Record<EmployeeHistoryField, string | null>>;

const FIELD_LABELS: Record<EmployeeHistoryField, string> = {
  status: "Employment status",
  payrollActive: "Payroll active",
  payType: "Pay type",
  hourlyRate: "Hourly rate",
  salaryAmount: "Salary",
  commissionRate: "Commission rate",
  pieceRate: "Piece rate",
  payGroupId: "Pay group",
  vacationPercent: "Vacation percent",
  vacationPayMethod: "Vacation pay method",
  vacationOpeningBalance: "Vacation opening balance",
  vacationAccrualBasis: "Vacation accrual basis",
  "banking.institutionNumber": "Bank institution number",
  "banking.transitNumber": "Bank transit number",
  "banking.accountNumberMasked": "Bank account",
  "taxProfile.federalTD1ClaimCents": "Federal TD1 claim",
  "taxProfile.provincialTD1ClaimCents": "Provincial TD1 claim",
  "taxProfile.taxProvinceCode": "Tax province",
  "taxProfile.taxYear": "Tax year",
};

function stringifyValue(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : null;
  }
  if (typeof value === "object" && value !== null && "toNumber" in value) {
    try {
      return String((value as { toNumber: () => number }).toNumber());
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export function fieldLabel(fieldName: string): string {
  if (fieldName in FIELD_LABELS) {
    return FIELD_LABELS[fieldName as EmployeeHistoryField];
  }
  return fieldName;
}

export function snapshotFromEmployee(employee: {
  status?: unknown;
  payrollActive?: unknown;
  payType?: unknown;
  hourlyRate?: unknown;
  salaryAmount?: unknown;
  commissionRate?: unknown;
  pieceRate?: unknown;
  payGroupId?: unknown;
  vacationPercent?: unknown;
  vacationPayMethod?: unknown;
  vacationOpeningBalance?: unknown;
  vacationAccrualBasis?: unknown;
  banking?: {
    institutionNumber?: unknown;
    transitNumber?: unknown;
    accountNumberMasked?: unknown;
  } | null;
  taxProfile?: {
    federalTD1ClaimCents?: unknown;
    provincialTD1ClaimCents?: unknown;
    taxProvinceCode?: unknown;
    taxYear?: unknown;
  } | null;
}): EmployeeHistorySnapshot {
  return {
    status: stringifyValue(employee.status),
    payrollActive: stringifyValue(employee.payrollActive),
    payType: stringifyValue(employee.payType),
    hourlyRate: stringifyValue(employee.hourlyRate),
    salaryAmount: stringifyValue(employee.salaryAmount),
    commissionRate: stringifyValue(employee.commissionRate),
    pieceRate: stringifyValue(employee.pieceRate),
    payGroupId: stringifyValue(employee.payGroupId),
    vacationPercent: stringifyValue(employee.vacationPercent),
    vacationPayMethod: stringifyValue(employee.vacationPayMethod),
    vacationOpeningBalance: stringifyValue(employee.vacationOpeningBalance),
    vacationAccrualBasis: stringifyValue(employee.vacationAccrualBasis),
    "banking.institutionNumber": stringifyValue(employee.banking?.institutionNumber),
    "banking.transitNumber": stringifyValue(employee.banking?.transitNumber),
    "banking.accountNumberMasked": stringifyValue(employee.banking?.accountNumberMasked),
    "taxProfile.federalTD1ClaimCents": stringifyValue(employee.taxProfile?.federalTD1ClaimCents),
    "taxProfile.provincialTD1ClaimCents": stringifyValue(
      employee.taxProfile?.provincialTD1ClaimCents,
    ),
    "taxProfile.taxProvinceCode": stringifyValue(employee.taxProfile?.taxProvinceCode),
    "taxProfile.taxYear": stringifyValue(employee.taxProfile?.taxYear),
  };
}

export async function loadEmployeeHistorySnapshot(employeeId: string) {
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { banking: true, taxProfile: true },
  });
  if (!employee) return null;
  return snapshotFromEmployee(employee);
}

export async function recordEmployeeFieldChanges(input: {
  companyId: string;
  employeeId: string;
  actorUserId?: string | null;
  before: EmployeeHistorySnapshot;
  after: EmployeeHistorySnapshot;
}) {
  const rows = EMPLOYEE_HISTORY_FIELDS.flatMap((fieldName) => {
    const oldValue = input.before[fieldName] ?? null;
    const newValue = input.after[fieldName] ?? null;
    if (oldValue === newValue) return [];
    return [
      {
        companyId: input.companyId,
        employeeId: input.employeeId,
        fieldName,
        oldValue,
        newValue,
        actorUserId: input.actorUserId ?? null,
      },
    ];
  });

  if (!rows.length) return 0;
  await prisma.employeeFieldChange.createMany({ data: rows });
  return rows.length;
}

/** Plain-language line for UI, e.g. "Salary changed from $X to $Y by Ava on …" */
export function formatFieldChangeSummary(input: {
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
  actorName: string | null;
  createdAt: Date | string;
  locale?: string;
}) {
  const label = fieldLabel(input.fieldName);
  const from = input.oldValue ?? "blank";
  const to = input.newValue ?? "blank";
  const when = new Date(input.createdAt).toLocaleString(input.locale || "en-CA", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const by = input.actorName?.trim() || "Someone";
  return `${label} changed from ${from} to ${to} by ${by} on ${when}.`;
}
