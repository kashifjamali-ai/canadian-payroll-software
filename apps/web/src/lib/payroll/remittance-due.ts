import type { RemitterType } from "@/lib/payroll-options";

/** Shift a date forward by N calendar days (simple Sprint 2 helper). */
function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

/** Next occurrence of day-of-month on or after `from` (UTC date parts). */
function nextDayOfMonthOnOrAfter(from: Date, dayOfMonth: number) {
  const y = from.getUTCFullYear();
  const m = from.getUTCMonth();
  const d = from.getUTCDate();
  if (d <= dayOfMonth) {
    return new Date(Date.UTC(y, m, dayOfMonth));
  }
  return new Date(Date.UTC(y, m + 1, dayOfMonth));
}

/**
 * CRA remitter due-date rules (plain-language calendar approximation for Sprint 2 UI).
 * Not a statutory engine — guidance dates only.
 */
export function remittanceDueDate(
  payDateInput: Date | string,
  remitterType: string | null | undefined,
): Date {
  const payDate = typeof payDateInput === "string" ? new Date(payDateInput) : new Date(payDateInput);
  const type = (remitterType || "REGULAR") as RemitterType;

  switch (type) {
    case "THRESHOLD_1":
      // By the 25th of the same month as the pay date.
      return new Date(Date.UTC(payDate.getUTCFullYear(), payDate.getUTCMonth(), 25));
    case "THRESHOLD_2":
      // Within 3 business days of pay date (approximate as +3 calendar days).
      return addDays(payDate, 3);
    case "QUARTERLY": {
      // By the 15th, one month after quarter end.
      const month = payDate.getUTCMonth(); // 0-11
      const quarterEndMonth = Math.floor(month / 3) * 3 + 2; // 2,5,8,11
      const year = payDate.getUTCFullYear();
      const dueMonth = quarterEndMonth + 1; // one month after quarter end
      return new Date(Date.UTC(year, dueMonth, 15));
    }
    case "REGULAR":
    default:
      // By the 15th of the following month.
      return nextDayOfMonthOnOrAfter(
        new Date(Date.UTC(payDate.getUTCFullYear(), payDate.getUTCMonth() + 1, 1)),
        15,
      );
  }
}

export function remittanceRuleLabelKey(remitterType: string | null | undefined) {
  switch (remitterType) {
    case "THRESHOLD_1":
      return "remitterThreshold1Hint" as const;
    case "THRESHOLD_2":
      return "remitterThreshold2Hint" as const;
    case "QUARTERLY":
      return "remitterQuarterlyHint" as const;
    default:
      return "remitterRegularHint" as const;
  }
}
