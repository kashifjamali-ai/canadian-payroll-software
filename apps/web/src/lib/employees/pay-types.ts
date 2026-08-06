export const EMPLOYEE_STATUSES = [
  "DRAFT",
  "ACTIVE",
  "LEAVE",
  "SEASONAL",
  "INACTIVE",
  "TERMINATED",
] as const;

export const EMPLOYMENT_TYPES = [
  "FULL_TIME",
  "PART_TIME",
  "CASUAL",
  "CONTRACT",
] as const;

export const PAY_TYPES = [
  "HOURLY",
  "SALARY",
  "PER_MILE",
  "PIECEWORK",
  "COMMISSION",
  "MIXED",
] as const;

export const PAYMENT_METHODS = [
  "DIRECT_DEPOSIT",
  "CHEQUE",
  "MANUAL",
] as const;

export const VACATION_PAYOUT_METHODS = [
  "EACH_PAY",
  "RETAINED",
] as const;

export const DOCUMENT_CATEGORIES = [
  "EMPLOYMENT_CONTRACT",
  "TD1",
  "DIRECT_DEPOSIT_FORM",
  "SIN_VERIFICATION",
  "WORK_PERMIT",
  "OTHER",
] as const;

export const PAYROLL_CUSTOMER_STATUSES = [
  "DRAFT",
  "REVIEW",
  "APPROVED",
  "FINALIZED",
  "VOID",
] as const;

export type PayTypeValue = (typeof PAY_TYPES)[number];
