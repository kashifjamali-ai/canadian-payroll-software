/**
 * Gross preview helpers for Sprint 2 — not statutory calculations.
 * Sprint 3 replaces this with the production Canadian payroll engine.
 */

import { commissionEarnings } from "@/lib/payroll/commission";

export function mockGrossPreview(input: {
  payType?: string | null;
  hourlyRate?: number | null;
  salaryAmount?: number | null;
  perMileRate?: number | null;
  pieceRate?: number | null;
  pieceUnits?: number;
  miles?: number;
  salaryPeriodAmount?: number | null;
  basePayAmount?: number | null;
  /** Commission % on the employee record (percent points or fraction). */
  commissionRate?: number | null;
  regularHours?: number;
  overtimeHours?: number;
  vacationHours?: number;
  statHolidayHours?: number;
  sickHours?: number;
  bonusAmount?: number;
  /**
   * For COMMISSION pay type: sales / commissionable amount for the period
   * (gross = base pay + rate % × this amount).
   * For other types: optional extra flat commission dollars from Add income.
   */
  commissionAmount?: number;
  vacationPayout?: number;
  expenseReimbursement?: number;
  otherIncome?: number;
  deductionAmount?: number;
  benefitAmount?: number;
  overtimeMultiplier?: number;
}) {
  const rate = Number(input.hourlyRate || 0);
  const regular = Number(input.regularHours || 0);
  const ot = Number(input.overtimeHours || 0);
  const otMult = Number(input.overtimeMultiplier || 1.5);
  const vacH = Number(input.vacationHours || 0);
  const statH = Number(input.statHolidayHours || 0);
  const sickH = Number(input.sickHours || 0);
  const bonus = Number(input.bonusAmount || 0);
  const commission = Number(input.commissionAmount || 0);
  const vacation = Number(input.vacationPayout || 0);
  const expense = Number(input.expenseReimbursement || 0);
  const other = Number(input.otherIncome || 0);
  const deduction = Number(input.deductionAmount || 0);
  const benefit = Number(input.benefitAmount || 0);
  const piece = Number(input.pieceRate || 0) * Number(input.pieceUnits || 0);
  const mileEarnings = Number(input.perMileRate || 0) * Number(input.miles || 0);
  const salarySlice =
    input.salaryPeriodAmount != null
      ? Number(input.salaryPeriodAmount)
      : Number(input.salaryAmount || 0) / 26;

  let earnings = 0;
  const payType = input.payType ?? "HOURLY";

  if (payType === "SALARY") {
    earnings = salarySlice + rate * ot * otMult;
  } else if (payType === "PER_MILE") {
    // Primary earnings = mileage rate × miles (not hourly × hours).
    earnings = mileEarnings;
  } else if (payType === "PIECEWORK") {
    earnings = piece;
  } else if (payType === "COMMISSION") {
    // Enter Pay quantity is sales amount; gross = base + rate % × sales.
    const base = Number(input.basePayAmount || 0);
    earnings =
      base +
      commissionEarnings({
        commissionRate: input.commissionRate,
        commissionableAmount: commission,
      });
  } else {
    earnings =
      rate * regular +
      rate * ot * otMult +
      rate * vacH +
      rate * statH +
      rate * sickH;
  }

  const extras =
    payType === "COMMISSION"
      ? bonus + vacation + expense + other + benefit - deduction
      : bonus + commission + vacation + expense + other + benefit - deduction;

  return round2(earnings + extras);
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Illustrative statutory breakdown for wizard Review / Approve steps.
 * Not CRA-accurate — replaced by the production Canadian payroll engine later.
 */
export function mockStatutoryPreview(grossPay: number) {
  const gross = Math.max(0, Number(grossPay) || 0);
  const cpp = round2(Math.min(gross * 0.0595, 150));
  const ei = round2(Math.min(gross * 0.0166, 40));
  const tax = round2(gross * 0.12);
  const net = round2(Math.max(0, gross - cpp - ei - tax));
  const employerCpp = round2(cpp);
  const employerEi = round2(ei * 1.4);
  const employerCost = round2(gross + employerCpp + employerEi);
  return {
    grossPay: round2(gross),
    cpp,
    ei,
    tax,
    netPay: net,
    employerCost,
    estimateOnly: true as const,
  };
}
