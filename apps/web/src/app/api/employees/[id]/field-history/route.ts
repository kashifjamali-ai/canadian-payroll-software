import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import {
  fieldLabel,
  formatFieldChangeSummary,
} from "@/lib/employees/field-history";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "employee.view");
  if (viewError) return viewError;

  const companyId = ctx!.activeCompany.id;
  const employee = await prisma.employee.findFirst({
    where: { id, companyId },
    select: { id: true },
  });
  if (!employee) return jsonError("Employee not found.", 404);

  const locale =
    new URL(request.url).searchParams.get("locale")?.trim() ||
    ctx!.user.preferredLocale ||
    "en-CA";

  const changes = await prisma.employeeFieldChange.findMany({
    where: { employeeId: id, companyId },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      actor: { select: { firstName: true, lastName: true, email: true } },
    },
  });

  return jsonOk({
    changes: changes.map((change) => {
      const actorName = change.actor
        ? `${change.actor.firstName} ${change.actor.lastName}`.trim()
        : null;
      return {
        id: change.id,
        fieldName: change.fieldName,
        fieldLabel: fieldLabel(change.fieldName),
        oldValue: change.oldValue,
        newValue: change.newValue,
        actorUserId: change.actorUserId,
        actorName,
        createdAt: change.createdAt.toISOString(),
        summary: formatFieldChangeSummary({
          fieldName: change.fieldName,
          oldValue: change.oldValue,
          newValue: change.newValue,
          actorName,
          createdAt: change.createdAt,
          locale,
        }),
      };
    }),
  });
}
