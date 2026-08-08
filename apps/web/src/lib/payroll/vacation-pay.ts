/**
 * Vacation pay helpers for Sprint 2 Enter Pay / Pay details.
 * EACH_PAY → dollars included in gross; RETAINED → accrued this period (not in gross).
 * Uses employee.vacationPayMethod + vacationPercent (same fields as Vacation tab / pay stubs).
 */

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export type VacationPayMethod = "EACH_PAY" | "RETAINED" | string | null | undefined;

export function vacationAmountFromEarnings(earnings: number, vacationPercent: number | null | undefined) {
  const pct = Number(vacationPercent || 0);
  if (!(pct > 0) || !(earnings > 0)) return 0;
  return round2(earnings * (pct / 100));
}

/** Amount included in this period's gross when method is Paid each period. */
export function vacationPayoutForPeriod(input: {
  method: VacationPayMethod;
  vacationPercent?: number | null;
  /** Earnings before vacation payout */
  baseEarnings: number;
}) {
  if (input.method !== "EACH_PAY") return 0;
  return vacationAmountFromEarnings(input.baseEarnings, input.vacationPercent);
}

/** Accrued this period when method is Accrue (not added to gross). */
export function vacationAccruedForPeriod(input: {
  method: VacationPayMethod;
  vacationPercent?: number | null;
  baseEarnings: number;
}) {
  if (input.method !== "RETAINED") return 0;
  return vacationAmountFromEarnings(input.baseEarnings, input.vacationPercent);
}
