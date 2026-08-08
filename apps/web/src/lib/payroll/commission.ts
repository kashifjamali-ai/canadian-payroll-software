/**
 * Commission rate on Employee may be entered as a percent (25) or a fraction (0.25).
 * Values > 1 are treated as percent points; values in (0, 1] as fractions.
 */
export function commissionRateAsFraction(rate: number | null | undefined): number {
  const n = Number(rate);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n > 1) return n / 100;
  return n;
}

/** Display percent points for UI (25 for 25%, whether stored as 25 or 0.25). */
export function commissionRateAsPercentPoints(rate: number | null | undefined): number {
  const n = Number(rate);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n > 1) return Math.round(n * 1000) / 1000;
  return Math.round(n * 100 * 1000) / 1000;
}

/**
 * Gross commission earnings for a period:
 * optional base pay + (commission % × commissionable amount).
 */
export function commissionEarnings(input: {
  commissionRate?: number | null;
  commissionableAmount?: number | null;
  basePayAmount?: number | null;
}): number {
  const fraction = commissionRateAsFraction(input.commissionRate);
  const amount = Number(input.commissionableAmount || 0);
  const base = Number(input.basePayAmount || 0);
  return Math.round((base + fraction * amount + Number.EPSILON) * 100) / 100;
}
