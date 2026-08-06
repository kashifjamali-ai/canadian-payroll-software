export const PAYROLL_FREQUENCIES = [
  { value: "WEEKLY", labelKey: "freqWeekly" as const },
  { value: "BIWEEKLY", labelKey: "freqBiweekly" as const },
  { value: "SEMIMONTHLY", labelKey: "freqSemimonthly" as const },
  { value: "MONTHLY", labelKey: "freqMonthly" as const },
] as const;

export const PAYMENT_METHODS = [
  { value: "DIRECT_DEPOSIT", labelKey: "payDirectDeposit" as const },
  { value: "CHEQUE", labelKey: "payCheque" as const },
  { value: "MANUAL", labelKey: "payManual" as const },
] as const;

export const REMITTANCE_FREQUENCIES = [
  { value: "MONTHLY", labelKey: "remitMonthly" as const },
  { value: "QUARTERLY", labelKey: "remitQuarterly" as const },
  { value: "ANNUAL", labelKey: "remitAnnual" as const },
] as const;

export const EMPLOYEE_STATUSES = [
  "ACTIVE",
  "ONBOARDING",
  "INACTIVE",
  "TERMINATED",
] as const;

export const EMPLOYMENT_TYPES = [
  "FULL_TIME",
  "PART_TIME",
  "SEASONAL",
  "CONTRACT",
] as const;

export const PAY_TYPES = ["HOURLY", "SALARY"] as const;

export type PayrollFrequency = (typeof PAYROLL_FREQUENCIES)[number]["value"];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["value"];
export type RemittanceFrequency = (typeof REMITTANCE_FREQUENCIES)[number]["value"];

export function isPayrollFrequency(value: string): value is PayrollFrequency {
  return PAYROLL_FREQUENCIES.some((o) => o.value === value);
}

export function isPaymentMethod(value: string): value is PaymentMethod {
  return PAYMENT_METHODS.some((o) => o.value === value);
}

export function isRemittanceFrequency(value: string): value is RemittanceFrequency {
  return REMITTANCE_FREQUENCIES.some((o) => o.value === value);
}
