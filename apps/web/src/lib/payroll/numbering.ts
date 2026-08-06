import { prisma } from "@/lib/prisma";

/**
 * Permanent payroll identifier: PR-YYYY-000001
 * Separate from pay-period label, adjustment numbers, and off-cycle numbers.
 */
export async function allocatePayrollNumber(companyId: string, taxYear?: number | null) {
  const year = taxYear ?? new Date().getFullYear();
  const prefix = `PR-${year}-`;

  const latest = await prisma.payRun.findFirst({
    where: {
      companyId,
      payrollNumber: { startsWith: prefix },
    },
    orderBy: { payrollNumber: "desc" },
    select: { payrollNumber: true },
  });

  let next = 1;
  if (latest?.payrollNumber) {
    const suffix = latest.payrollNumber.slice(prefix.length);
    const parsed = Number.parseInt(suffix, 10);
    if (Number.isFinite(parsed)) next = parsed + 1;
  }

  return `${prefix}${String(next).padStart(6, "0")}`;
}
