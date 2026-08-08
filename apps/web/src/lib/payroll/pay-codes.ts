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
  /** Whether this earning/benefit is subject to CPP (guidance for engine). */
  cppApplicable?: boolean;
  /** Whether this earning/benefit is subject to EI (guidance for engine). */
  eiApplicable?: boolean;
  /** Whether subject to federal/provincial income tax (guidance for engine). */
  taxApplicable?: boolean;
};

function income(
  code: string,
  label: string,
  cpp = true,
  ei = true,
  tax = true,
): PayCodeDef {
  return {
    code,
    label,
    kind: "INCOME",
    system: true,
    cppApplicable: cpp,
    eiApplicable: ei,
    taxApplicable: tax,
  };
}

function deduction(code: string, label: string): PayCodeDef {
  return {
    code,
    label,
    kind: "DEDUCTION",
    system: true,
    cppApplicable: false,
    eiApplicable: false,
    taxApplicable: false,
  };
}

function benefit(code: string, label: string, cpp = true, ei = false, tax = false): PayCodeDef {
  return {
    code,
    label,
    kind: "BENEFIT",
    system: true,
    cppApplicable: cpp,
    eiApplicable: ei,
    taxApplicable: tax,
  };
}

export const DEFAULT_INCOME_TYPES: PayCodeDef[] = [
  // CRA: regular earnings, salary, hourly, bonus, commission, OT, holiday, retro are taxable.
  income("REGULAR", "Regular"),
  income("SALARY", "Salary"),
  income("HOURLY", "Hourly"),
  income("VACATION", "Vacation"),
  income("BONUS", "Bonus"),
  income("COMMISSION", "Commission"),
  income("OVERTIME", "Overtime"),
  income("HOLIDAY", "Holiday Pay"),
  income("RETRO", "Retro Pay"),
  // Taxable allowances by default; employers can turn off for non-taxable types.
  income("ALLOWANCE", "Allowance"),
  // Expense reimbursements are typically non-taxable when properly accounted.
  income("EXPENSE", "Expense Reimbursement", false, false, false),
  income("OTHER_INCOME", "Other"),
];

export const DEFAULT_DEDUCTION_TYPES: PayCodeDef[] = [
  deduction("FED_TAX", "Federal Tax"),
  deduction("CPP", "CPP"),
  deduction("CPP2", "CPP2"),
  deduction("EI", "EI"),
  deduction("UNION", "Union"),
  deduction("RRSP", "RRSP"),
  deduction("PENSION", "Pension"),
  deduction("ADVANCE", "Advance"),
  deduction("LOAN", "Loan"),
  deduction("GARNISHMENT", "Garnishment"),
  deduction("DONATION", "Donation"),
  deduction("PARKING", "Parking"),
  deduction("OTHER_DED", "Other"),
];

export const DEFAULT_BENEFIT_TYPES: PayCodeDef[] = [
  benefit("HEALTH", "Health"),
  benefit("DENTAL", "Dental"),
  benefit("LIFE", "Life"),
  benefit("VISION", "Vision"),
  benefit("CAR", "Car Allowance"),
  benefit("HOUSING", "Housing"),
  benefit("CELL", "Cell Phone"),
  benefit("OTHER_BEN", "Other"),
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

function normalizeCode(def: PayCodeDef, fallback: PayCodeDef): PayCodeDef {
  return {
    ...fallback,
    ...def,
    cppApplicable: def.cppApplicable ?? fallback.cppApplicable ?? def.kind !== "DEDUCTION",
    eiApplicable: def.eiApplicable ?? fallback.eiApplicable ?? def.kind === "INCOME",
    taxApplicable:
      def.taxApplicable ??
      fallback.taxApplicable ??
      (def.kind === "INCOME" && def.code !== "EXPENSE"),
  };
}

export function mergePayCodeCatalog(stored: unknown): PayCodeCatalog {
  const defaults = defaultPayCodeCatalog();
  if (!stored || typeof stored !== "object") return defaults;
  const raw = stored as Partial<PayCodeCatalog>;

  function mergeList(storedList: PayCodeDef[] | undefined, defaultsList: PayCodeDef[]) {
    if (!Array.isArray(storedList) || !storedList.length) {
      return defaultsList.map((c) => ({ ...c }));
    }
    const byCode = new Map(defaultsList.map((c) => [c.code, c]));
    return storedList.map((c) => normalizeCode(c, byCode.get(c.code) ?? c));
  }

  return {
    income: mergeList(raw.income, defaults.income),
    deduction: mergeList(raw.deduction, defaults.deduction),
    benefit: mergeList(raw.benefit, defaults.benefit),
  };
}

export type PayLineItem = {
  id: string;
  kind: PayCodeKind;
  code: string;
  label: string;
  amount: number;
  note?: string;
  cppApplicable?: boolean;
  eiApplicable?: boolean;
  taxApplicable?: boolean;
};

export function sumLines(lines: PayLineItem[] | undefined, kind?: PayCodeKind) {
  return (lines || [])
    .filter((l) => (kind ? l.kind === kind : true))
    .reduce((s, l) => s + Number(l.amount || 0), 0);
}
