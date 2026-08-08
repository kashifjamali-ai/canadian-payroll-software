import { ContractorStatus } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  legalName: z.string().trim().min(1).max(160),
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

async function nextContractorNumber(companyId: string) {
  const count = await prisma.contractor.count({ where: { companyId } });
  return `C${String(count + 1).padStart(4, "0")}`;
}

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
    createdAt: c.createdAt.toISOString(),
  };
}

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "contractor.view");
  if (viewError) return viewError;

  const contractors = await prisma.contractor.findMany({
    where: { companyId: ctx!.activeCompany.id, archivedAt: null },
    orderBy: { legalName: "asc" },
  });

  return jsonOk({ contractors: contractors.map(serialize) });
}

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const manageError = requirePermission(ctx!, "contractor.manage");
  if (manageError) return manageError;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid contractor payload.");

  const companyId = ctx!.activeCompany.id;
  const contractorNumber = await nextContractorNumber(companyId);
  const data = parsed.data;

  const contractor = await prisma.contractor.create({
    data: {
      companyId,
      contractorNumber,
      legalName: data.legalName,
      operatingName: data.operatingName ?? null,
      email: data.email ?? null,
      phone: data.phone ?? null,
      businessNumber: data.businessNumber ?? null,
      sinLast3: data.sinLast3 ?? null,
      addressLine1: data.addressLine1 ?? null,
      city: data.city ?? null,
      provinceCode: data.provinceCode ?? null,
      postalCode: data.postalCode ?? null,
      paymentTerms: data.paymentTerms ?? null,
      defaultRate: data.defaultRate ?? null,
      rateUnit: data.rateUnit ?? null,
      gstHstRegistered: data.gstHstRegistered ?? false,
      gstHstNumber: data.gstHstRegistered ? data.gstHstNumber ?? null : null,
      notes: data.notes ?? null,
      status: data.status ?? ContractorStatus.ACTIVE,
    },
  });

  await recordActivity({
    summary: `Contractor ${contractor.legalName} created`,
    action: "contractor.created",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId,
    entityType: "Contractor",
    entityId: contractor.id,
    ...requestMeta(request),
  });

  return jsonOk({ contractor: serialize(contractor) });
}
