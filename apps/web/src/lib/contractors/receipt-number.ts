import { prisma } from "@/lib/prisma";

/** Next RCT-###### for a company (stable, sequential, human-facing). */
export async function allocateContractorReceiptNumber(companyId: string): Promise<string> {
  const existing = await prisma.contractorPayment.findMany({
    where: { companyId, receiptNumber: { not: null } },
    select: { receiptNumber: true },
  });
  let max = 0;
  for (const row of existing) {
    const m = /^RCT-(\d+)$/i.exec(row.receiptNumber || "");
    if (m) max = Math.max(max, Number(m[1]));
  }
  // Also count rows without a number so backfill stays ahead of legacy rows.
  const legacyCount = await prisma.contractorPayment.count({
    where: { companyId, receiptNumber: null },
  });
  const next = Math.max(max, legacyCount) + 1;
  return `RCT-${String(next).padStart(6, "0")}`;
}

/** Assign RCT numbers to legacy payments missing one (idempotent). */
export async function ensureContractorReceiptNumbers(companyId: string) {
  const missing = await prisma.contractorPayment.findMany({
    where: { companyId, receiptNumber: null },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (missing.length === 0) return;

  const withNumbers = await prisma.contractorPayment.findMany({
    where: { companyId, receiptNumber: { not: null } },
    select: { receiptNumber: true },
  });
  let max = 0;
  for (const row of withNumbers) {
    const m = /^RCT-(\d+)$/i.exec(row.receiptNumber || "");
    if (m) max = Math.max(max, Number(m[1]));
  }

  for (const row of missing) {
    max += 1;
    const receiptNumber = `RCT-${String(max).padStart(6, "0")}`;
    await prisma.contractorPayment.update({
      where: { id: row.id },
      data: { receiptNumber },
    });
  }
}
