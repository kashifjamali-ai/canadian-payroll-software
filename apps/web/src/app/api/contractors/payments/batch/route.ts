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

/**
 * Batch record contractor payments — distinct from Run Payroll.
 * No pay-period / pay-group logic; each row is an independent ContractorPayment.
 */
const batchSchema = z.object({
  paidOn: z.string().datetime().optional(),
  description: z.string().trim().max(200).optional().nullable(),
  payments: z
    .array(
      z.object({
        contractorId: z.string().min(1),
        amount: z.number().positive(),
        description: z.string().trim().max(200).optional().nullable(),
      }),
    )
    .min(1)
    .max(100),
});

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const manageError = requirePermission(ctx!, "contractor.manage");
  if (manageError) return manageError;

  const body = await request.json().catch(() => null);
  const parsed = batchSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid batch payment payload.");

  const companyId = ctx!.activeCompany.id;
  const paidOn = new Date(parsed.data.paidOn ?? new Date().toISOString());
  const taxYear = paidOn.getUTCFullYear();
  const sharedDescription = parsed.data.description ?? null;

  const contractorIds = [...new Set(parsed.data.payments.map((p) => p.contractorId))];
  const contractors = await prisma.contractor.findMany({
    where: { companyId, id: { in: contractorIds }, archivedAt: null, status: "ACTIVE" },
  });
  const byId = new Map(contractors.map((c) => [c.id, c]));
  if (contractors.length !== contractorIds.length) {
    return jsonError("One or more contractors were not found or are inactive.");
  }

  await ensureContractorReceiptNumbers(companyId);

  const created = [];
  for (const row of parsed.data.payments) {
    const contractor = byId.get(row.contractorId)!;
    const receiptNumber = await allocateContractorReceiptNumber(companyId);
    const payment = await prisma.contractorPayment.create({
      data: {
        companyId,
        contractorId: row.contractorId,
        taxYear,
        paidOn,
        amount: row.amount,
        description: row.description ?? sharedDescription,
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

    created.push({
      id: payment.id,
      receiptNumber: payment.receiptNumber,
      paidOn: payment.paidOn.toISOString(),
      amount: Number(payment.amount),
      description: payment.description,
      taxYear: payment.taxYear,
      contractorId: contractor.id,
      contractorName: contractor.legalName,
      contractorNumber: contractor.contractorNumber,
    });
  }

  return jsonOk({ payments: created, count: created.length });
}
