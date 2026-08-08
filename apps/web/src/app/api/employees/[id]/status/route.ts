import { EmployeeStatus } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import {
  recordEmployeeFieldChanges,
  snapshotFromEmployee,
} from "@/lib/employees/field-history";
import { serializeEmployeeList } from "@/lib/employees/serialize";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const statusSchema = z.object({
  action: z.enum(["activate", "deactivate", "terminate"]),
  terminationDate: z.string().datetime().optional(),
});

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

  const body = await request.json().catch(() => null);
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid status action.");

  let status: EmployeeStatus;
  let terminationDate: Date | null = existing.terminationDate;
  let payrollActive = existing.payrollActive;

  switch (parsed.data.action) {
    case "activate":
      status = EmployeeStatus.ACTIVE;
      payrollActive = true;
      terminationDate = null;
      break;
    case "deactivate":
      status = EmployeeStatus.INACTIVE;
      payrollActive = false;
      break;
    case "terminate":
      status = EmployeeStatus.TERMINATED;
      payrollActive = false;
      terminationDate = parsed.data.terminationDate
        ? new Date(parsed.data.terminationDate)
        : new Date();
      break;
    default:
      return jsonError("Unknown action.");
  }

  const beforeSnapshot = snapshotFromEmployee(existing);
  const updated = await prisma.employee.update({
    where: { id },
    data: { status, payrollActive, terminationDate },
  });

  await recordEmployeeFieldChanges({
    companyId: ctx!.activeCompany.id,
    employeeId: id,
    actorUserId: ctx!.user.id,
    before: beforeSnapshot,
    after: snapshotFromEmployee(updated),
  });

  await recordActivity({
    summary: `Employee ${parsed.data.action}d: ${updated.firstName} ${updated.lastName}`,
    action: `employee.${parsed.data.action}`,
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId: ctx!.activeCompany.id,
    entityType: "Employee",
    entityId: id,
    ...requestMeta(request),
  });

  return jsonOk({ employee: serializeEmployeeList(updated) });
}
