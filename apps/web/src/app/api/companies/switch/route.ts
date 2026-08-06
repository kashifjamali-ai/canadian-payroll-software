import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { writeAuditLog, correlationIdFromRequest } from "@/lib/audit";
import { getSessionFromCookies, requestMeta } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api";
import { canSwitchIntoCompany } from "@/lib/tenant/authorized-companies";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  companyId: z.string().min(1),
});

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const session = await getSessionFromCookies();
  if (!session) {
    return jsonError("Unauthorized", 401);
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid company.");
  }

  const membership = await prisma.companyMembership.findUnique({
    where: {
      userId_companyId: {
        userId: session.user.id,
        companyId: parsed.data.companyId,
      },
    },
    include: { company: true },
  });

  if (
    !membership ||
    membership.company.status === "ARCHIVED" ||
    !canSwitchIntoCompany(membership.company.status)
  ) {
    return jsonError("You do not have access to that company.", 403);
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: { activeCompanyId: membership.companyId },
  });

  await writeAuditLog({
    action: "company.switched",
    actorUserId: session.user.id,
    organizationId: membership.company.organizationId,
    companyId: membership.companyId,
    entityType: "Company",
    entityId: membership.companyId,
    correlationId: correlationIdFromRequest(request),
    ...requestMeta(request),
  });

  return jsonOk({
    ok: true,
    companyId: membership.companyId,
    legalName: membership.company.legalName,
    needsSetup:
      membership.company.status === "ONBOARDING" ||
      membership.company.status === "PROSPECT",
  });
}
