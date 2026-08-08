import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import {
  allocateContractorReceiptNumber,
  ensureContractorReceiptNumbers,
} from "@/lib/contractors/receipt-number";
import { prisma } from "@/lib/prisma";

const paymentSchema = z.object({
  paidOn: z.string().datetime(),
  amount: z.number().positive(),
  description: z.string().trim().max(200).optional().nullable(),
  invoiceRef: z.string().trim().max(80).optional().nullable(),
  taxYear: z.number().int().min(2000).max(2100).optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "contractor.view");
  if (viewError) return viewError;

  const companyId = ctx!.activeCompany.id;
  const contractor = await prisma.contractor.findFirst({
    where: { id, companyId },
    select: { id: true },
  });
  if (!contractor) return jsonError("Contractor not found.", 404);

  await ensureContractorReceiptNumbers(companyId);

  const payments = await prisma.contractorPayment.findMany({
    where: { contractorId: id, companyId },
    include: {
      contractor: { select: { id: true, legalName: true, contractorNumber: true } },
    },
    orderBy: { paidOn: "desc" },
    take: 100,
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

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const manageError = requirePermission(ctx!, "contractor.manage");
  if (manageError) return manageError;

  const body = await request.json().catch(() => null);
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid payment payload.");

  const companyId = ctx!.activeCompany.id;
  const contractor = await prisma.contractor.findFirst({
    where: { id, companyId },
  });
  if (!contractor) return jsonError("Contractor not found.", 404);

  const paidOn = new Date(parsed.data.paidOn);
  const taxYear = parsed.data.taxYear ?? paidOn.getUTCFullYear();
  await ensureContractorReceiptNumbers(companyId);
  const receiptNumber = await allocateContractorReceiptNumber(companyId);

  const payment = await prisma.contractorPayment.create({
    data: {
      companyId,
      contractorId: id,
      taxYear,
      paidOn,
      amount: parsed.data.amount,
      description: parsed.data.description ?? null,
      invoiceRef: parsed.data.invoiceRef ?? null,
      receiptNumber,
    },
  });

  await recordActivity({
    summary: `Contractor payment recorded for ${contractor.legalName}`,
    action: "contractor.payment_recorded",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId,
    entityType: "ContractorPayment",
    entityId: payment.id,
    ...requestMeta(request),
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
      contractorId: contractor.id,
      contractorName: contractor.legalName,
      contractorNumber: contractor.contractorNumber,
    },
  });
}
