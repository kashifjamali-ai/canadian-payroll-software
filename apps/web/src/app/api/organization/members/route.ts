import { OrgRole, OrganizationType } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { friendlyOrgRole } from "@/lib/rbac/friendly-roles";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  membershipId: z.string().min(1),
  role: z.nativeEnum(OrgRole).optional(),
  clientIds: z.array(z.string()).optional(),
});

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (ctx!.mode !== OrganizationType.ACCOUNTING_FIRM || !ctx!.organization) {
    return jsonError("Accountant firm context required.", 403);
  }
  const permError = requirePermission(ctx!, "org.members.manage");
  if (permError) {
    const viewOnly = requirePermission(ctx!, "org.clients.view");
    if (viewOnly) return viewOnly;
  }

  const orgId = ctx!.organization.id;
  const members = await prisma.membership.findMany({
    where: { organizationId: orgId },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          companyMemberships: {
            where: { company: { organizationId: orgId } },
            include: {
              company: { select: { id: true, legalName: true, operatingName: true } },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return jsonOk({
    members: members.map((m) => ({
      membershipId: m.id,
      userId: m.user.id,
      email: m.user.email,
      firstName: m.user.firstName,
      lastName: m.user.lastName,
      name: `${m.user.firstName} ${m.user.lastName}`.trim(),
      role: m.role,
      roleLabel: friendlyOrgRole(m.role),
      clients: m.user.companyMemberships.map((cm) => ({
        id: cm.company.id,
        legalName: cm.company.legalName,
        operatingName: cm.company.operatingName,
        role: cm.role,
      })),
    })),
  });
}

export async function PATCH(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (ctx!.mode !== OrganizationType.ACCOUNTING_FIRM || !ctx!.organization) {
    return jsonError("Accountant firm context required.", 403);
  }
  const permError = requirePermission(ctx!, "org.members.manage");
  if (permError) return permError;

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid member update.");

  const orgId = ctx!.organization.id;
  const membership = await prisma.membership.findFirst({
    where: { id: parsed.data.membershipId, organizationId: orgId },
  });
  if (!membership) return jsonError("Member not found.", 404);

  if (parsed.data.role) {
    await prisma.membership.update({
      where: { id: membership.id },
      data: { role: parsed.data.role },
    });
  }

  if (parsed.data.clientIds) {
    const authorizedClients = await prisma.company.findMany({
      where: { organizationId: orgId, id: { in: parsed.data.clientIds } },
      select: { id: true },
    });
    const allowed = new Set(authorizedClients.map((c) => c.id));
    const nextIds = parsed.data.clientIds.filter((id) => allowed.has(id));

    const existing = await prisma.companyMembership.findMany({
      where: {
        userId: membership.userId,
        company: { organizationId: orgId },
      },
    });
    const existingIds = new Set(existing.map((e) => e.companyId));
    const toAdd = nextIds.filter((id) => !existingIds.has(id));
    const toRemove = existing.filter((e) => !nextIds.includes(e.companyId));

    await prisma.$transaction([
      ...toAdd.map((companyId) =>
        prisma.companyMembership.create({
          data: {
            userId: membership.userId,
            companyId,
            role: "COMPANY_ADMIN",
          },
        }),
      ),
      ...toRemove.map((e) =>
        prisma.companyMembership.delete({ where: { id: e.id } }),
      ),
    ]);
  }

  await recordActivity({
    summary: "Accountant user assignments updated",
    action: "org.member.updated",
    actorUserId: ctx!.user.id,
    organizationId: orgId,
    entityType: "Membership",
    entityId: membership.id,
    ...requestMeta(request),
  });

  return jsonOk({ ok: true });
}
