import type { PayrollFrequency } from "@/lib/payroll-options";

export type PeriodDates = {
  start: Date;
  end: Date;
  payDate: Date;
  label: string;
};

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, days: number) {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
}

function lastDayOfMonth(year: number, month: number) {
  return new Date(year, month + 1, 0);
}

/**
 * Suggest pay-period dates for a payroll frequency.
 * Local-dev helper — not a full calendar engine.
 */
export function suggestPeriodDates(
  frequency: PayrollFrequency,
  now = new Date(),
): PeriodDates {
  const today = startOfDay(now);

  if (frequency === "WEEKLY") {
    const day = today.getDay(); // 0 Sun … 6 Sat
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const start = addDays(today, mondayOffset);
    const end = addDays(start, 6);
    const payDate = addDays(end, 3);
    return { start, end, payDate, label: `PP-${start.toISOString().slice(0, 10)}` };
  }

  if (frequency === "SEMIMONTHLY") {
    const day = today.getDate();
    const year = today.getFullYear();
    const month = today.getMonth();
    if (day <= 15) {
      const start = new Date(year, month, 1);
      const end = new Date(year, month, 15);
      const payDate = new Date(year, month, 15);
      return { start, end, payDate, label: `PP-${start.toISOString().slice(0, 10)}` };
    }
    const start = new Date(year, month, 16);
    const end = lastDayOfMonth(year, month);
    const payDate = end;
    return { start, end, payDate, label: `PP-${start.toISOString().slice(0, 10)}` };
  }

  if (frequency === "MONTHLY") {
    const year = today.getFullYear();
    const month = today.getMonth();
    const start = new Date(year, month, 1);
    const end = lastDayOfMonth(year, month);
    const payDate = addDays(end, 3);
    return { start, end, payDate, label: `PP-${start.toISOString().slice(0, 10)}` };
  }

  // BIWEEKLY default
  const end = today;
  const start = addDays(end, -13);
  const payDate = addDays(end, 3);
  return { start, end, payDate, label: `PP-${start.toISOString().slice(0, 10)}` };
}

/** Period length in calendar days for standard hours suggestions. */
export function standardHoursForFrequency(frequency: PayrollFrequency, weeklyHours = 40) {
  switch (frequency) {
    case "WEEKLY":
      return weeklyHours;
    case "SEMIMONTHLY":
      return Math.round((weeklyHours * 52) / 24);
    case "MONTHLY":
      return Math.round((weeklyHours * 52) / 12);
    case "BIWEEKLY":
    default:
      return weeklyHours * 2;
  }
}

export function salarySliceForFrequency(annualSalary: number, frequency: PayrollFrequency) {
  const periods =
    frequency === "WEEKLY"
      ? 52
      : frequency === "SEMIMONTHLY"
        ? 24
        : frequency === "MONTHLY"
          ? 12
          : 26;
  return Math.round((annualSalary / periods + Number.EPSILON) * 100) / 100;
}
