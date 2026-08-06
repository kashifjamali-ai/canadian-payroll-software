import { OrganizationType } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { assertCompanyAccess, getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  body: z.string().trim().min(1).max(5000),
});

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteParams) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (ctx!.mode !== OrganizationType.ACCOUNTING_FIRM) {
    return jsonError("Clients are only available for accounting firms.", 403);
  }

  const { id } = await params;
  const access = await assertCompanyAccess(ctx!.user.id, id);
  if (!access || access.company.organizationId !== ctx!.organization?.id) {
    return jsonError("Client not found.", 404);
  }

  const permError = requirePermission(ctx!, "org.clients.manage");
  if (permError) return permError;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid note.");
  }

  const note = await prisma.clientNote.create({
    data: {
      companyId: id,
      authorId: ctx!.user.id,
      body: parsed.data.body,
    },
  });

  await recordActivity({
    summary: "Client note added",
    action: "client.note_added",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization!.id,
    companyId: id,
    entityType: "ClientNote",
    entityId: note.id,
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
