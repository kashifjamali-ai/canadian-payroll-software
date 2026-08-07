import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { isPayrollFrequency } from "@/lib/payroll-options";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  frequency: z.string().trim().min(1).max(40),
});

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "payroll.view");
  if (viewError) return viewError;

  const companyId = ctx!.activeCompany.id;
  const groups = await prisma.payGroup.findMany({
    where: { companyId },
    orderBy: { name: "asc" },
    include: { _count: { select: { employees: true } } },
  });

  return jsonOk({
    payGroups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      frequency: g.frequency,
      employeeCount: g._count.employees,
    })),
  });
}

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const permError = requirePermission(ctx!, "company.settings.manage");
  if (permError) return permError;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid pay group.");
  if (!isPayrollFrequency(parsed.data.frequency)) {
    return jsonError("Invalid pay frequency.");
  }

  const companyId = ctx!.activeCompany.id;
  try {
    const group = await prisma.payGroup.create({
      data: {
        companyId,
        name: parsed.data.name,
        frequency: parsed.data.frequency,
      },
    });
    await recordActivity({
      summary: `Pay group created: ${group.name}`,
      action: "pay_group.created",
      actorUserId: ctx!.user.id,
      organizationId: ctx!.organization?.id,
      companyId,
      entityType: "PayGroup",
      entityId: group.id,
      ...requestMeta(request),
    });
    return jsonOk({ payGroup: group });
  } catch {
    return jsonError("A pay group with that name already exists.", 409);
  }
}
