import { OrganizationType } from "@prisma/client";
import { requireCsrf } from "@/lib/api-guard";
import { writeAuditLog, correlationIdFromRequest } from "@/lib/audit";
import { getSessionFromCookies, requestMeta } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { prisma } from "@/lib/prisma";

/** Leave employer client workspace and return to Accountant Portal (firm mode). */
export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const session = await getSessionFromCookies();
  if (!session) return jsonError("Unauthorized", 401);

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (ctx!.mode !== OrganizationType.ACCOUNTING_FIRM) {
    return jsonError("Only accounting firm users can clear client workspace.", 403);
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: { activeCompanyId: null },
  });

  await writeAuditLog({
    action: "company.cleared_active",
    actorUserId: session.user.id,
    organizationId: ctx!.organization?.id,
    entityType: "User",
    entityId: session.user.id,
    correlationId: correlationIdFromRequest(request),
    ...requestMeta(request),
  });

  return jsonOk({ ok: true });
}
