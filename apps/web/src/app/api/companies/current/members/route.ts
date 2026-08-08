import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const permError = requirePermission(ctx!, "company.invite");
  if (permError) return permError;

  const companyId = ctx!.activeCompany.id;
  const memberships = await prisma.companyMembership.findMany({
    where: { companyId },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return jsonOk({
    members: memberships.map((m) => ({
      id: m.id,
      userId: m.userId,
      role: m.role,
      email: m.user.email,
      name: `${m.user.firstName} ${m.user.lastName}`.trim(),
      createdAt: m.createdAt.toISOString(),
    })),
  });
}
