import { InvitationStatus } from "@prisma/client";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteParams) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;

  const { id } = await params;
  const invitation = await prisma.invitation.findUnique({ where: { id } });
  if (!invitation) {
    return jsonError("Invitation not found.", 404);
  }

  const orgOk =
    invitation.organizationId &&
    invitation.organizationId === ctx!.organization?.id;
  const companyOk =
    invitation.companyId &&
    ctx!.memberships.some((m) => m.companyId === invitation.companyId);
  if (!orgOk && !companyOk) {
    return jsonError("Forbidden", 403);
  }

  await prisma.invitation.update({
    where: { id },
    data: { status: InvitationStatus.REVOKED, revokedAt: new Date() },
  });

  await recordActivity({
    summary: "Invitation revoked",
    action: "invitation.revoked",
    actorUserId: ctx!.user.id,
    organizationId: invitation.organizationId,
    companyId: invitation.companyId,
    entityType: "Invitation",
    entityId: invitation.id,
    ...requestMeta(request),
  });

  return jsonOk({ ok: true });
}
