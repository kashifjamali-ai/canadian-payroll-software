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

export const REMITTER_TYPES = [
  { value: "REGULAR", labelKey: "remitterRegular" as const, hintKey: "remitterRegularHint" as const },
  { value: "THRESHOLD_1", labelKey: "remitterThreshold1" as const, hintKey: "remitterThreshold1Hint" as const },
  { value: "THRESHOLD_2", labelKey: "remitterThreshold2" as const, hintKey: "remitterThreshold2Hint" as const },
  { value: "QUARTERLY", labelKey: "remitterQuarterly" as const, hintKey: "remitterQuarterlyHint" as const },
] as const;

export const EI_RATE_CATEGORIES = [
  { value: "STANDARD", labelKey: "eiRateStandard" as const },
  { value: "REDUCED", labelKey: "eiRateReduced" as const },
] as const;

export type RemitterType = (typeof REMITTER_TYPES)[number]["value"];

export function isRemitterType(value: string): value is RemitterType {
  return REMITTER_TYPES.some((o) => o.value === value);
}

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
