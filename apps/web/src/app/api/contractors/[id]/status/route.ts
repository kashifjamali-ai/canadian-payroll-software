import { ContractorStatus } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const statusSchema = z.object({
  action: z.enum(["activate", "deactivate"]),
});

export async function POST(request: Request, context: RouteContext) {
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
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid status action.");

  const status =
    parsed.data.action === "activate" ? ContractorStatus.ACTIVE : ContractorStatus.INACTIVE;

  const contractor = await prisma.contractor.update({
    where: { id },
    data: { status },
  });

  await recordActivity({
    summary: `Contractor ${parsed.data.action}d: ${contractor.legalName}`,
    action: `contractor.${parsed.data.action}`,
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId: ctx!.activeCompany.id,
    entityType: "Contractor",
    entityId: contractor.id,
    ...requestMeta(request),
  });

  return jsonOk({
    contractor: {
      id: contractor.id,
      status: contractor.status,
      legalName: contractor.legalName,
      contractorNumber: contractor.contractorNumber,
    },
  });
}
