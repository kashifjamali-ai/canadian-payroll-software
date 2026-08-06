import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { serializeEmployeeDetail } from "@/lib/employees/serialize";
import { finalizeEmployee } from "@/lib/employees/wizard";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { id } = await context.params;
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const existing = await prisma.employee.findFirst({
    where: { id, companyId: ctx!.activeCompany.id },
  });
  if (!existing) return jsonError("Employee not found.", 404);

  const result = await finalizeEmployee(id);
  if (!result.ok) {
    return jsonError(result.error, 400, result.errors ? { errors: result.errors } : undefined);
  }

  const employee = await prisma.employee.findFirst({
    where: { id },
    include: {
      employments: { orderBy: { effectiveFrom: "desc" } },
      earningComponents: { orderBy: { sortOrder: "asc" } },
      banking: true,
      taxProfile: true,
      documents: { orderBy: { uploadedAt: "desc" } },
      notes: { orderBy: { createdAt: "desc" } },
    },
  });

  await recordActivity({
    summary: `Employee finalized: ${employee!.firstName} ${employee!.lastName}`,
    action: "employee.finalized",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId: ctx!.activeCompany.id,
    entityType: "Employee",
    entityId: id,
    ...requestMeta(request),
  });

  return jsonOk({
    employee: serializeEmployeeDetail(employee!),
    warnings: result.warnings || [],
  });
}
