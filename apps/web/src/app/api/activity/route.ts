import { requireApiUser } from "@/lib/api-guard";
import { jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;

  const orgId = ctx!.organization?.id;
  const companyId = ctx!.activeCompany?.id;

  const events = await prisma.activityEvent.findMany({
    where: {
      OR: [
        orgId ? { organizationId: orgId } : undefined,
        companyId ? { companyId } : undefined,
      ].filter(Boolean) as Array<{ organizationId?: string; companyId?: string }>,
    },
    include: {
      actor: { select: { firstName: true, lastName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return jsonOk({
    items: events.map((e) => ({
      id: e.id,
      summary: e.summary,
      action: e.action,
      createdAt: e.createdAt.toISOString(),
      actor: e.actor ? `${e.actor.firstName} ${e.actor.lastName}` : null,
    })),
  });
}
