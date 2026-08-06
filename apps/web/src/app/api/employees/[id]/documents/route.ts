import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const postSchema = z.object({
  title: z.string().trim().min(1).max(200),
  category: z.string().trim().max(80).default("GENERAL"),
  notes: z.string().trim().max(2000).optional().nullable(),
  storagePath: z.string().trim().max(500).optional().nullable(),
});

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
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid document data.");

  const doc = await prisma.employeeDocument.create({
    data: {
      employeeId: id,
      title: parsed.data.title,
      category: parsed.data.category,
      notes: parsed.data.notes,
      storagePath: parsed.data.storagePath ?? `/storage/documents/${id}/${Date.now()}.stub`,
    },
  });

  await recordActivity({
    summary: `Document added for ${employee.firstName} ${employee.lastName}: ${doc.title}`,
    action: "employee.document_added",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId: ctx!.activeCompany.id,
    entityType: "EmployeeDocument",
    entityId: doc.id,
    ...requestMeta(request),
  });

  return jsonOk({
    document: {
      id: doc.id,
      title: doc.title,
      category: doc.category,
      notes: doc.notes,
      storagePath: doc.storagePath,
      uploadedAt: doc.uploadedAt.toISOString(),
    },
  });
}
