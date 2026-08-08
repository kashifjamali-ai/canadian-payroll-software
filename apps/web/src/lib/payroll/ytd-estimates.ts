/**
 * Sprint 2 YTD estimates from finalized pay-run items + mock statutory preview.
 * Replaced by engine-backed YearToDateTotal ledgers in Sprint 3/4.
 */

import { PayRunStatus } from "@prisma/client";
import { mockStatutoryPreview } from "@/lib/payroll/mock-calc";
import { prisma } from "@/lib/prisma";

export type YtdEstimate = {
  grossPay: number;
  cpp: number;
  ei: number;
  tax: number;
  netPay: number;
  calendarYear: number;
};

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export async function estimateYtdForEmployees(input: {
  companyId: string;
  employeeIds: string[];
  calendarYear: number;
  /** When set, exclude this pay run from prior totals (caller adds current separately). */
  excludePayRunId?: string | null;
}): Promise<Map<string, YtdEstimate>> {
  const map = new Map<string, YtdEstimate>();
  for (const id of input.employeeIds) {
    map.set(id, {
      grossPay: 0,
      cpp: 0,
      ei: 0,
      tax: 0,
      netPay: 0,
      calendarYear: input.calendarYear,
    });
  }
  if (input.employeeIds.length === 0) return map;

  const yearStart = new Date(input.calendarYear, 0, 1);
  const yearEnd = new Date(input.calendarYear + 1, 0, 1);

  const items = await prisma.payrollItem.findMany({
    where: {
      employeeId: { in: input.employeeIds },
      payRun: {
        companyId: input.companyId,
        id: input.excludePayRunId ? { not: input.excludePayRunId } : undefined,
        status: {
          in: [
            PayRunStatus.FINALIZED,
            PayRunStatus.APPROVED,
            PayRunStatus.PAID,
            PayRunStatus.PROCESSING,
          ],
        },
        payPeriod: {
          payDate: { gte: yearStart, lt: yearEnd },
        },
      },
    },
    select: {
      employeeId: true,
      grossPreview: true,
      deductionAmount: true,
    },
  });

  for (const item of items) {
    const gross = Number(item.grossPreview || 0);
    const statutory = mockStatutoryPreview(gross);
    const deductions = Number(item.deductionAmount || 0);
    const net = Math.max(0, statutory.netPay - deductions);
    const cur = map.get(item.employeeId);
    if (!cur) continue;
    cur.grossPay = round2(cur.grossPay + gross);
    cur.cpp = round2(cur.cpp + statutory.cpp);
    cur.ei = round2(cur.ei + statutory.ei);
    cur.tax = round2(cur.tax + statutory.tax);
    cur.netPay = round2(cur.netPay + net);
  }

  return map;
}

export function addCurrentPeriodToYtd(
  prior: YtdEstimate,
  current: { gross: number; cpp: number; ei: number; tax: number; net: number },
): YtdEstimate {
  return {
    calendarYear: prior.calendarYear,
    grossPay: round2(prior.grossPay + current.gross),
    cpp: round2(prior.cpp + current.cpp),
    ei: round2(prior.ei + current.ei),
    tax: round2(prior.tax + current.tax),
    netPay: round2(prior.netPay + current.net),
  };
}
