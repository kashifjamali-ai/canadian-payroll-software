import { PayType } from "@prisma/client";

/** Primary pay types shown in employer UI (excludes MIXED until multi-component UX ships). */
export const PRIMARY_PAY_TYPES = [
  PayType.HOURLY,
  PayType.SALARY,
  PayType.COMMISSION,
  PayType.PER_MILE,
  PayType.PIECEWORK,
] as const;

export type CompensationFields = {
  payType: PayType;
  hourlyRate?: number | null;
  salaryAmount?: number | null;
  commissionRate?: number | null;
  commissionDescription?: string | null;
  pieceRate?: number | null;
  pieceUnitLabel?: string | null;
  perMileRate?: number | null;
  defaultRegularHours?: number | null;
  overtimeMultiplier?: number | null;
  overtimeEligible?: boolean | null;
  basePayAmount?: number | null;
};

const EMPTY: Omit<CompensationFields, "payType"> = {
  hourlyRate: null,
  salaryAmount: null,
  commissionRate: null,
  commissionDescription: null,
  pieceRate: null,
  pieceUnitLabel: null,
  perMileRate: null,
  defaultRegularHours: null,
  overtimeMultiplier: null,
  // Non-nullable on Employee — never write null through Prisma.
  overtimeEligible: false,
  basePayAmount: null,
};

/** Saskatchewan Employment Act baseline OT multiplier (editable per employee). */
export const DEFAULT_OVERTIME_MULTIPLIER = 1.5;

/**
 * Keep only fields relevant to the selected pay type.
 * Clears every other compensation amount so stale values cannot affect payroll.
 */
export function normalizeCompensationForPayType(
  input: CompensationFields,
): CompensationFields {
  const payType = input.payType;
  switch (payType) {
    case PayType.HOURLY: {
      const multiplier =
        input.overtimeMultiplier != null && input.overtimeMultiplier > 0
          ? input.overtimeMultiplier
          : DEFAULT_OVERTIME_MULTIPLIER;
      return {
        payType,
        ...EMPTY,
        hourlyRate: input.hourlyRate ?? null,
        defaultRegularHours: input.defaultRegularHours ?? null,
        overtimeMultiplier: multiplier,
        overtimeEligible: input.overtimeEligible ?? true,
      };
    }
    case PayType.SALARY:
      return {
        payType,
        ...EMPTY,
        salaryAmount: input.salaryAmount ?? null,
        // Contracted standard hours for future ROE (does not affect gross).
        defaultRegularHours: input.defaultRegularHours ?? 40,
      };
    case PayType.COMMISSION:
      return {
        payType,
        ...EMPTY,
        commissionRate: input.commissionRate ?? null,
        commissionDescription: input.commissionDescription ?? null,
        basePayAmount: input.basePayAmount ?? null,
      };
    case PayType.PER_MILE:
      return {
        payType,
        ...EMPTY,
        perMileRate: input.perMileRate ?? null,
      };
    case PayType.PIECEWORK:
      return {
        payType,
        ...EMPTY,
        pieceRate: input.pieceRate ?? null,
        pieceUnitLabel: input.pieceUnitLabel ?? null,
      };
    case PayType.MIXED:
      return {
        payType,
        hourlyRate: input.hourlyRate ?? null,
        salaryAmount: input.salaryAmount ?? null,
        commissionRate: input.commissionRate ?? null,
        commissionDescription: input.commissionDescription ?? null,
        pieceRate: input.pieceRate ?? null,
        pieceUnitLabel: input.pieceUnitLabel ?? null,
        perMileRate: input.perMileRate ?? null,
        defaultRegularHours: input.defaultRegularHours ?? null,
        overtimeMultiplier: input.overtimeMultiplier ?? null,
        overtimeEligible: input.overtimeEligible ?? null,
        basePayAmount: input.basePayAmount ?? null,
      };
    default:
      return { payType, ...EMPTY };
  }
}

export function overtimeRateFromHourly(
  hourlyRate: number | null | undefined,
  multiplier: number | null | undefined = DEFAULT_OVERTIME_MULTIPLIER,
): number | null {
  if (hourlyRate == null || !Number.isFinite(hourlyRate)) return null;
  const m =
    multiplier != null && Number.isFinite(multiplier) && multiplier > 0
      ? multiplier
      : DEFAULT_OVERTIME_MULTIPLIER;
  return Math.round(hourlyRate * m * 10000) / 10000;
}

export function usesHourlyFields(payType: string) {
  return payType === PayType.HOURLY || payType === PayType.MIXED;
}

export function usesSalaryFields(payType: string) {
  return payType === PayType.SALARY || payType === PayType.MIXED;
}

export function usesCommissionFields(payType: string) {
  return payType === PayType.COMMISSION || payType === PayType.MIXED;
}

export function usesPerMileFields(payType: string) {
  return payType === PayType.PER_MILE || payType === PayType.MIXED;
}

export function usesPieceFields(payType: string) {
  return payType === PayType.PIECEWORK || payType === PayType.MIXED;
}
