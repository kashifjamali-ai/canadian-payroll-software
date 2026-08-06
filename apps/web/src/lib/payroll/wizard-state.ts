import { z } from "zod";
import { isPayrollFrequency, type PayrollFrequency } from "@/lib/payroll-options";

export const PAYROLL_WIZARD_STEPS = [
  "payGroup",
  "employees",
  "enter",
  "review",
  "approve",
] as const;

export type PayrollWizardStepKey = (typeof PAYROLL_WIZARD_STEPS)[number];

export type PayrollWizardState = {
  payFrequency: PayrollFrequency;
  selectedEmployeeIds: string[];
  /** Highest step the user has successfully reached (1–5). */
  maxReachedStep: number;
};

export const payrollWizardStateSchema = z.object({
  payFrequency: z.string(),
  selectedEmployeeIds: z.array(z.string()),
  maxReachedStep: z.number().int().min(1).max(5),
});

export function defaultWizardState(
  payFrequency: PayrollFrequency = "BIWEEKLY",
): PayrollWizardState {
  return {
    payFrequency,
    selectedEmployeeIds: [],
    maxReachedStep: 1,
  };
}

export function parseWizardState(
  raw: unknown,
  fallbackFrequency: PayrollFrequency = "BIWEEKLY",
): PayrollWizardState {
  const base = defaultWizardState(fallbackFrequency);
  if (!raw || typeof raw !== "object") return base;
  const parsed = payrollWizardStateSchema.safeParse(raw);
  if (!parsed.success) return base;
  const freq = isPayrollFrequency(parsed.data.payFrequency)
    ? parsed.data.payFrequency
    : fallbackFrequency;
  return {
    payFrequency: freq,
    selectedEmployeeIds: [...new Set(parsed.data.selectedEmployeeIds)],
    maxReachedStep: parsed.data.maxReachedStep,
  };
}

export function stepKeyFromIndex(step: number): PayrollWizardStepKey {
  const idx = Math.min(Math.max(step, 1), 5) - 1;
  return PAYROLL_WIZARD_STEPS[idx]!;
}

export function clampWizardStep(step: number, maxReached: number, locked: boolean) {
  if (locked) return 5;
  const ceiling = Math.min(Math.max(maxReached, 1), 5);
  return Math.min(Math.max(step, 1), ceiling);
}
