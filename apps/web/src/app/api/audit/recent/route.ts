import { CompanyRole } from "@prisma/client";
import { getSessionFromCookies } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return jsonError("Unauthorized", 401);
  }

  const activeCompanyId = session.user.activeCompanyId;
  if (!activeCompanyId) {
    return jsonError("No active company.", 400);
  }

  const membership = session.user.companyMemberships.find(
    (m) => m.companyId === activeCompanyId,
  );
  if (
    !membership ||
    (membership.role !== CompanyRole.COMPANY_ADMIN &&
      membership.role !== CompanyRole.EMPLOYER_APPROVER)
  ) {
    return jsonError("Forbidden", 403);
  }

  const logs = await prisma.auditLog.findMany({
    where: {
      OR: [
        { companyId: activeCompanyId },
        { actorUserId: session.user.id, companyId: null },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 25,
    select: {
      id: true,
      action: true,
      entityType: true,
      entityId: true,
      createdAt: true,
      actorUserId: true,
      companyId: true,
      reason: true,
      metadata: true,
    },
  });

  return jsonOk({ logs });
}
