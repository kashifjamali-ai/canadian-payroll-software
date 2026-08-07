export const CUSTOM_REPORT_BASE_TYPES = [
  "PAY_PERIOD",
  "SUMMARY_BY_DATE",
  "DETAIL_BY_DATE",
  "DETAIL_BY_EMPLOYEE",
  "PD7A",
  "VACATION",
] as const;

export type CustomReportBaseType = (typeof CUSTOM_REPORT_BASE_TYPES)[number];

export const CUSTOM_REPORT_COLUMN_GROUPS = {
  earnings: [
    "gross",
    "regularHours",
    "overtimeHours",
    "salary",
    "commission",
    "bonus",
    "vacationPay",
  ],
  deductions: ["cpp", "ei", "tax", "otherDeductions", "net"],
  employeeInfo: [
    "employeeNumber",
    "employeeName",
    "payGroup",
    "payType",
    "province",
    "status",
  ],
} as const;

export type CustomReportColumn =
  (typeof CUSTOM_REPORT_COLUMN_GROUPS)[keyof typeof CUSTOM_REPORT_COLUMN_GROUPS][number];

export const ALL_CUSTOM_REPORT_COLUMNS = [
  ...CUSTOM_REPORT_COLUMN_GROUPS.earnings,
  ...CUSTOM_REPORT_COLUMN_GROUPS.deductions,
  ...CUSTOM_REPORT_COLUMN_GROUPS.employeeInfo,
] as const;

export type CustomReportScope = {
  dateFrom?: string | null;
  dateTo?: string | null;
  payGroupId?: string | null;
  employeeIds?: string[];
  payRunId?: string | null;
};

export function isCustomReportBaseType(value: string): value is CustomReportBaseType {
  return (CUSTOM_REPORT_BASE_TYPES as readonly string[]).includes(value);
}

export function sanitizeColumns(columns: unknown): CustomReportColumn[] {
  if (!Array.isArray(columns)) return [];
  const allowed = new Set<string>(ALL_CUSTOM_REPORT_COLUMNS);
  return columns
    .map(String)
    .filter((c): c is CustomReportColumn => allowed.has(c));
}
