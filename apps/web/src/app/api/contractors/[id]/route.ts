import { ContractorStatus } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const updateSchema = z.object({
  legalName: z.string().trim().min(1).max(160).optional(),
  operatingName: z.string().trim().max(160).optional().nullable(),
  email: z.string().trim().email().max(200).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  businessNumber: z.string().trim().max(40).optional().nullable(),
  sinLast3: z.string().trim().max(3).optional().nullable(),
  addressLine1: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  provinceCode: z.string().trim().max(10).optional().nullable(),
  postalCode: z.string().trim().max(20).optional().nullable(),
  paymentTerms: z.string().trim().max(80).optional().nullable(),
  defaultRate: z.number().min(0).optional().nullable(),
  rateUnit: z.string().trim().max(40).optional().nullable(),
  gstHstRegistered: z.boolean().optional(),
  gstHstNumber: z.string().trim().max(40).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  status: z.nativeEnum(ContractorStatus).optional(),
});

function serialize(c: {
  id: string;
  contractorNumber: string;
  legalName: string;
  operatingName: string | null;
  email: string | null;
  phone: string | null;
  businessNumber: string | null;
  sinLast3: string | null;
  paymentTerms: string | null;
  defaultRate: unknown;
  rateUnit: string | null;
  gstHstRegistered?: boolean;
  gstHstNumber?: string | null;
  status: ContractorStatus;
  provinceCode: string | null;
  addressLine1?: string | null;
  city?: string | null;
  postalCode?: string | null;
  notes?: string | null;
  createdAt: Date;
}) {
  return {
    id: c.id,
    contractorNumber: c.contractorNumber,
    legalName: c.legalName,
    operatingName: c.operatingName,
    email: c.email,
    phone: c.phone,
    businessNumber: c.businessNumber,
    sinLast3: c.sinLast3,
    sinMasked: c.sinLast3 ? `*** *** ${c.sinLast3}` : null,
    paymentTerms: c.paymentTerms,
    defaultRate: c.defaultRate != null ? Number(c.defaultRate) : null,
    rateUnit: c.rateUnit,
    gstHstRegistered: Boolean(c.gstHstRegistered),
    gstHstNumber: c.gstHstNumber ?? null,
    status: c.status,
    provinceCode: c.provinceCode,
    addressLine1: c.addressLine1 ?? null,
    city: c.city ?? null,
    postalCode: c.postalCode ?? null,
    notes: c.notes ?? null,
    createdAt: c.createdAt.toISOString(),
  };
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "contractor.view");
  if (viewError) return viewError;

  const contractor = await prisma.contractor.findFirst({
    where: { id, companyId: ctx!.activeCompany.id, archivedAt: null },
  });
  if (!contractor) return jsonError("Contractor not found.", 404);

  return jsonOk({ contractor: serialize(contractor) });
}

export async function PATCH(request: Request, context: RouteContext) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { id } = await context.params;
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const manageError = requirePermission(ctx!, "contractor.manage");
  if (manageError) return manageError;

  const existing = await prisma.contractor.findFirst({
    where: { id, companyId: ctx!.activeCompany.id, archivedAt: null },
  });
  if (!existing) return jsonError("Contractor not found.", 404);

  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid contractor payload.");

  const data = parsed.data;
  const gstRegistered = data.gstHstRegistered ?? existing.gstHstRegistered;

  const contractor = await prisma.contractor.update({
    where: { id },
    data: {
      ...(data.legalName !== undefined ? { legalName: data.legalName } : {}),
      ...(data.operatingName !== undefined ? { operatingName: data.operatingName } : {}),
      ...(data.email !== undefined ? { email: data.email } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.businessNumber !== undefined ? { businessNumber: data.businessNumber } : {}),
      ...(data.sinLast3 !== undefined ? { sinLast3: data.sinLast3 } : {}),
      ...(data.addressLine1 !== undefined ? { addressLine1: data.addressLine1 } : {}),
      ...(data.city !== undefined ? { city: data.city } : {}),
      ...(data.provinceCode !== undefined ? { provinceCode: data.provinceCode } : {}),
      ...(data.postalCode !== undefined ? { postalCode: data.postalCode } : {}),
      ...(data.paymentTerms !== undefined ? { paymentTerms: data.paymentTerms } : {}),
      ...(data.defaultRate !== undefined ? { defaultRate: data.defaultRate } : {}),
      ...(data.rateUnit !== undefined ? { rateUnit: data.rateUnit } : {}),
      ...(data.gstHstRegistered !== undefined ? { gstHstRegistered: data.gstHstRegistered } : {}),
      gstHstNumber: gstRegistered
        ? data.gstHstNumber !== undefined
          ? data.gstHstNumber
          : existing.gstHstNumber
        : null,
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
    },
  });

  await recordActivity({
    summary: `Contractor ${contractor.legalName} updated`,
    action: "contractor.updated",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId: ctx!.activeCompany.id,
    entityType: "Contractor",
    entityId: contractor.id,
    ...requestMeta(request),
  });

  return jsonOk({ contractor: serialize(contractor) });
}
