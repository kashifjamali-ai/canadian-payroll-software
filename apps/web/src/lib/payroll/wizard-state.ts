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
  /** Company PayGroup id selected for this run (not a bare frequency). */
  payGroupId: string | null;
  payFrequency: PayrollFrequency;
  selectedEmployeeIds: string[];
  /** Employees flagged and excluded from this run (still listed for review). */
  excludedEmployeeIds: string[];
  /** Highest step the user has successfully reached (1–5). */
  maxReachedStep: number;
  /** Optional note when an accountant requests changes. */
  changeRequestNote?: string | null;
};

export const payrollWizardStateSchema = z.object({
  payGroupId: z.string().trim().min(1).max(40).optional().nullable(),
  payFrequency: z.string(),
  selectedEmployeeIds: z.array(z.string()),
  excludedEmployeeIds: z.array(z.string()).optional(),
  maxReachedStep: z.number().int().min(1).max(5),
  changeRequestNote: z.string().max(2000).optional().nullable(),
});

export function defaultWizardState(
  payFrequency: PayrollFrequency = "BIWEEKLY",
): PayrollWizardState {
  return {
    payGroupId: null,
    payFrequency,
    selectedEmployeeIds: [],
    excludedEmployeeIds: [],
    maxReachedStep: 1,
    changeRequestNote: null,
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
    payGroupId: parsed.data.payGroupId?.trim() || null,
    payFrequency: freq,
    selectedEmployeeIds: [...new Set(parsed.data.selectedEmployeeIds)],
    excludedEmployeeIds: [...new Set(parsed.data.excludedEmployeeIds || [])],
    maxReachedStep: parsed.data.maxReachedStep,
    changeRequestNote: parsed.data.changeRequestNote ?? null,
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
