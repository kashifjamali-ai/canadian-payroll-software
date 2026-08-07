import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { isPayrollFrequency } from "@/lib/payroll-options";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  frequency: z.string().trim().min(1).max(40).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const permError = requirePermission(ctx!, "company.settings.manage");
  if (permError) return permError;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid pay group.");
  if (parsed.data.frequency && !isPayrollFrequency(parsed.data.frequency)) {
    return jsonError("Invalid pay frequency.");
  }

  const companyId = ctx!.activeCompany.id;
  const existing = await prisma.payGroup.findFirst({ where: { id, companyId } });
  if (!existing) return jsonError("Pay group not found.", 404);

  try {
    const group = await prisma.payGroup.update({
      where: { id },
      data: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.frequency ? { frequency: parsed.data.frequency } : {}),
      },
    });
    await recordActivity({
      summary: `Pay group updated: ${group.name}`,
      action: "pay_group.updated",
      actorUserId: ctx!.user.id,
      organizationId: ctx!.organization?.id,
      companyId,
      entityType: "PayGroup",
      entityId: group.id,
      ...requestMeta(request),
    });
    return jsonOk({ payGroup: group });
  } catch {
    return jsonError("Unable to update pay group.", 409);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const permError = requirePermission(ctx!, "company.settings.manage");
  if (permError) return permError;

  const { id } = await params;
  const companyId = ctx!.activeCompany.id;
  const existing = await prisma.payGroup.findFirst({
    where: { id, companyId },
    include: { _count: { select: { employees: true } } },
  });
  if (!existing) return jsonError("Pay group not found.", 404);
  if (existing._count.employees > 0) {
    return jsonError("Move or unassign employees before deleting this pay group.", 400);
  }

  await prisma.payGroup.delete({ where: { id } });
  await recordActivity({
    summary: `Pay group deleted: ${existing.name}`,
    action: "pay_group.deleted",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId,
    entityType: "PayGroup",
    entityId: id,
    ...requestMeta(request),
  });
  return jsonOk({ ok: true });
}
