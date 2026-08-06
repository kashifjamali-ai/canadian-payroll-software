import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const schema = z.object({
  body: z.string().trim().min(1).max(5000),
});

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const employee = await prisma.employee.findFirst({
    where: { id, companyId: ctx!.activeCompany.id },
    select: { id: true },
  });
  if (!employee) return jsonError("Employee not found.", 404);

  const notes = await prisma.employeeNote.findMany({
    where: { employeeId: id },
    orderBy: { createdAt: "desc" },
  });

  return jsonOk({
    notes: notes.map((note) => ({
      id: note.id,
      body: note.body,
      createdAt: note.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request, context: RouteContext) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { id } = await context.params;
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const employee = await prisma.employee.findFirst({
    where: { id, companyId: ctx!.activeCompany.id },
  });
  if (!employee) return jsonError("Employee not found.", 404);

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid note.");

  const note = await prisma.employeeNote.create({
    data: {
      employeeId: id,
      authorId: ctx!.user.id,
      body: parsed.data.body,
    },
  });

  await recordActivity({
    summary: `Employee note added: ${employee.firstName} ${employee.lastName}`,
    action: "employee.note_added",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId: ctx!.activeCompany.id,
    entityType: "Employee",
    entityId: id,
    ...requestMeta(request),
  });

  return jsonOk({
    ok: true,
    note: {
      id: note.id,
      body: note.body,
      createdAt: note.createdAt.toISOString(),
    },
  });
}
