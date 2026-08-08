import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { ensureContractorReceiptNumbers } from "@/lib/contractors/receipt-number";
import { prisma } from "@/lib/prisma";

/**
 * Company-wide contractor payment list.
 * Same ContractorPayment rows T4A will aggregate by contractor + taxYear later.
 */
export async function GET(request: Request) {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "contractor.view");
  if (viewError) return viewError;

  const companyId = ctx!.activeCompany.id;
  const url = new URL(request.url);
  const contractorId = url.searchParams.get("contractorId")?.trim() || null;
  const taxYearRaw = url.searchParams.get("taxYear")?.trim();
  const from = url.searchParams.get("from")?.trim();
  const to = url.searchParams.get("to")?.trim();
  const taxYear = taxYearRaw ? Number(taxYearRaw) : null;

  const paidOnFilter: { gte?: Date; lte?: Date } = {};
  if (from) {
    const d = new Date(from);
    if (!Number.isNaN(d.getTime())) paidOnFilter.gte = d;
  }
  if (to) {
    const d = new Date(to);
    if (!Number.isNaN(d.getTime())) paidOnFilter.lte = d;
  }

  await ensureContractorReceiptNumbers(companyId);

  const payments = await prisma.contractorPayment.findMany({
    where: {
      companyId,
      ...(contractorId ? { contractorId } : {}),
      ...(taxYear && Number.isFinite(taxYear) ? { taxYear } : {}),
      ...(Object.keys(paidOnFilter).length ? { paidOn: paidOnFilter } : {}),
    },
    include: {
      contractor: {
        select: {
          id: true,
          legalName: true,
          contractorNumber: true,
        },
      },
    },
    orderBy: { paidOn: "desc" },
    take: 200,
  });

  return jsonOk({
    payments: payments.map((p) => ({
      id: p.id,
      receiptNumber: p.receiptNumber,
      paidOn: p.paidOn.toISOString(),
      amount: Number(p.amount),
      description: p.description,
      invoiceRef: p.invoiceRef,
      taxYear: p.taxYear,
      contractorId: p.contractorId,
      contractorName: p.contractor.legalName,
      contractorNumber: p.contractor.contractorNumber,
    })),
  });
}
