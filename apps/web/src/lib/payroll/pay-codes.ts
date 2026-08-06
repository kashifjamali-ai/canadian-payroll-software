/**
 * Canadian payroll code catalogs for Sprint 2 UX.
 * Statutory amounts are NOT calculated here — labels/catalog only.
 * Companies can customize via Company.payCodeCatalog JSON.
 */

export type PayCodeKind = "INCOME" | "DEDUCTION" | "BENEFIT";

export type PayCodeDef = {
  code: string;
  label: string;
  kind: PayCodeKind;
  system?: boolean;
  archived?: boolean;
};

export const DEFAULT_INCOME_TYPES: PayCodeDef[] = [
  { code: "REGULAR", label: "Regular", kind: "INCOME", system: true },
  { code: "SALARY", label: "Salary", kind: "INCOME", system: true },
  { code: "HOURLY", label: "Hourly", kind: "INCOME", system: true },
  { code: "VACATION", label: "Vacation", kind: "INCOME", system: true },
  { code: "BONUS", label: "Bonus", kind: "INCOME", system: true },
  { code: "COMMISSION", label: "Commission", kind: "INCOME", system: true },
  { code: "OVERTIME", label: "Overtime", kind: "INCOME", system: true },
  { code: "HOLIDAY", label: "Holiday Pay", kind: "INCOME", system: true },
  { code: "RETRO", label: "Retro Pay", kind: "INCOME", system: true },
  { code: "ALLOWANCE", label: "Allowance", kind: "INCOME", system: true },
  { code: "EXPENSE", label: "Expense Reimbursement", kind: "INCOME", system: true },
  { code: "OTHER_INCOME", label: "Other", kind: "INCOME", system: true },
];

export const DEFAULT_DEDUCTION_TYPES: PayCodeDef[] = [
  { code: "FED_TAX", label: "Federal Tax", kind: "DEDUCTION", system: true },
  { code: "CPP", label: "CPP", kind: "DEDUCTION", system: true },
  { code: "CPP2", label: "CPP2", kind: "DEDUCTION", system: true },
  { code: "EI", label: "EI", kind: "DEDUCTION", system: true },
  { code: "UNION", label: "Union", kind: "DEDUCTION", system: true },
  { code: "RRSP", label: "RRSP", kind: "DEDUCTION", system: true },
  { code: "PENSION", label: "Pension", kind: "DEDUCTION", system: true },
  { code: "ADVANCE", label: "Advance", kind: "DEDUCTION", system: true },
  { code: "LOAN", label: "Loan", kind: "DEDUCTION", system: true },
  { code: "GARNISHMENT", label: "Garnishment", kind: "DEDUCTION", system: true },
  { code: "DONATION", label: "Donation", kind: "DEDUCTION", system: true },
  { code: "PARKING", label: "Parking", kind: "DEDUCTION", system: true },
  { code: "OTHER_DED", label: "Other", kind: "DEDUCTION", system: true },
];

export const DEFAULT_BENEFIT_TYPES: PayCodeDef[] = [
  { code: "HEALTH", label: "Health", kind: "BENEFIT", system: true },
  { code: "DENTAL", label: "Dental", kind: "BENEFIT", system: true },
  { code: "LIFE", label: "Life", kind: "BENEFIT", system: true },
  { code: "VISION", label: "Vision", kind: "BENEFIT", system: true },
  { code: "CAR", label: "Car Allowance", kind: "BENEFIT", system: true },
  { code: "HOUSING", label: "Housing", kind: "BENEFIT", system: true },
  { code: "CELL", label: "Cell Phone", kind: "BENEFIT", system: true },
  { code: "OTHER_BEN", label: "Other", kind: "BENEFIT", system: true },
];

export type PayCodeCatalog = {
  income: PayCodeDef[];
  deduction: PayCodeDef[];
  benefit: PayCodeDef[];
};

export function defaultPayCodeCatalog(): PayCodeCatalog {
  return {
    income: DEFAULT_INCOME_TYPES.map((c) => ({ ...c })),
    deduction: DEFAULT_DEDUCTION_TYPES.map((c) => ({ ...c })),
    benefit: DEFAULT_BENEFIT_TYPES.map((c) => ({ ...c })),
  };
}

export function mergePayCodeCatalog(stored: unknown): PayCodeCatalog {
  const defaults = defaultPayCodeCatalog();
  if (!stored || typeof stored !== "object") return defaults;
  const raw = stored as Partial<PayCodeCatalog>;
  return {
    income: Array.isArray(raw.income) && raw.income.length ? raw.income : defaults.income,
    deduction:
      Array.isArray(raw.deduction) && raw.deduction.length ? raw.deduction : defaults.deduction,
    benefit: Array.isArray(raw.benefit) && raw.benefit.length ? raw.benefit : defaults.benefit,
  };
}

export type PayLineItem = {
  id: string;
  kind: PayCodeKind;
  code: string;
  label: string;
  amount: number;
  note?: string;
};

export function sumLines(lines: PayLineItem[] | undefined, kind?: PayCodeKind) {
  return (lines || [])
    .filter((l) => (kind ? l.kind === kind : true))
    .reduce((s, l) => s + Number(l.amount || 0), 0);
}
