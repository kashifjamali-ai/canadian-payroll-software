import { z } from "zod";
import { requireCsrf, requireApiUser } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email().max(200).optional().nullable(),
  website: z.string().trim().max(200).optional().nullable(),
});

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.organization) {
    return jsonError("No active organization.", 404);
  }

  const org = ctx!.organization;
  return jsonOk({
    organization: {
      id: org.id,
      name: org.name,
      type: org.type,
      phone: org.phone,
      email: org.email,
      website: org.website,
    },
    orgRole: ctx!.orgMembership?.role ?? null,
    mode: ctx!.mode,
  });
}

export async function PATCH(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.organization) {
    return jsonError("No active organization.", 404);
  }

  const permError = requirePermission(ctx!, "org.settings.manage");
  if (permError) return permError;

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid organization data.");
  }

  const organization = await prisma.organization.update({
    where: { id: ctx!.organization.id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
      ...(parsed.data.email !== undefined ? { email: parsed.data.email } : {}),
      ...(parsed.data.website !== undefined ? { website: parsed.data.website } : {}),
    },
  });

  await recordActivity({
    summary: "Organization settings updated",
    action: "org.updated",
    actorUserId: ctx!.user.id,
    organizationId: organization.id,
    entityType: "Organization",
    entityId: organization.id,
    ...requestMeta(request),
  });

  return jsonOk({
    ok: true,
    organization: {
      id: organization.id,
      name: organization.name,
      type: organization.type,
      phone: organization.phone,
      email: organization.email,
      website: organization.website,
    },
  });
}
