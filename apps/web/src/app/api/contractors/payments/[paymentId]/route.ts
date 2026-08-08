import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { ensureContractorReceiptNumbers } from "@/lib/contractors/receipt-number";
import { prisma } from "@/lib/prisma";

/** Single contractor payment receipt — shared by per-contractor and company-wide history. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ paymentId: string }> },
) {
  const { paymentId } = await params;
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "contractor.view");
  if (viewError) return viewError;

  const companyId = ctx!.activeCompany.id;
  await ensureContractorReceiptNumbers(companyId);

  const payment = await prisma.contractorPayment.findFirst({
    where: { id: paymentId, companyId },
    include: {
      contractor: {
        select: {
          id: true,
          legalName: true,
          contractorNumber: true,
        },
      },
    },
  });
  if (!payment) return jsonError("Payment not found.", 404);

  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: {
      legalName: true,
      operatingName: true,
      businessNumber: true,
      addressLine1: true,
      addressLine2: true,
      city: true,
      provinceCode: true,
      postalCode: true,
    },
  });

  return jsonOk({
    payment: {
      id: payment.id,
      receiptNumber: payment.receiptNumber,
      paidOn: payment.paidOn.toISOString(),
      amount: Number(payment.amount),
      description: payment.description,
      invoiceRef: payment.invoiceRef,
      taxYear: payment.taxYear,
      contractor: payment.contractor,
      company: company
        ? {
            legalName: company.legalName,
            operatingName: company.operatingName,
            businessNumber: company.businessNumber,
            addressLine1: company.addressLine1,
            addressLine2: company.addressLine2,
            city: company.city,
            provinceCode: company.provinceCode,
            postalCode: company.postalCode,
          }
        : null,
    },
  });
}
