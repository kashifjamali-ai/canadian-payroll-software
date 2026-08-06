import { CompanyStatus, OrganizationType } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { assertCompanyAccess, getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  clientStatus: z.nativeEnum(CompanyStatus).optional(),
  status: z.nativeEnum(CompanyStatus).optional(),
  tags: z.array(z.string().trim().min(1).max(60)).optional(),
  archive: z.boolean().optional(),
});

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteParams) {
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

  const permError = requirePermission(ctx!, "org.clients.view");
  if (permError) return permError;

  const company = await prisma.company.findUnique({
    where: { id },
    include: {
      tags: { include: { tag: true } },
      notes: {
        include: { author: { select: { firstName: true, lastName: true } } },
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });

  return jsonOk({
    client: {
      id: company!.id,
      legalName: company!.legalName,
      operatingName: company!.operatingName,
      provinceCode: company!.provinceCode,
      clientStatus: company!.clientStatus,
      status: company!.status,
      businessNumber: company!.businessNumber,
      generalEmail: company!.generalEmail,
      tags: company!.tags.map((t) => t.tag.name),
      notes: company!.notes.map((n) => ({
        id: n.id,
        body: n.body,
        createdAt: n.createdAt.toISOString(),
        author: `${n.author.firstName} ${n.author.lastName}`,
      })),
    },
  });
}

export async function PATCH(request: Request, { params }: RouteParams) {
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
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid client update.");
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.clientStatus) data.clientStatus = parsed.data.clientStatus;
  if (parsed.data.status) data.status = parsed.data.status;
  if (parsed.data.archive) {
    data.status = CompanyStatus.ARCHIVED;
    data.clientStatus = CompanyStatus.ARCHIVED;
  }

  const company = await prisma.company.update({
    where: { id },
    data,
  });

  if (parsed.data.tags) {
    const orgId = ctx!.organization!.id;
    for (const name of parsed.data.tags) {
      await prisma.clientTag.upsert({
        where: { organizationId_name: { organizationId: orgId, name } },
        update: {},
        create: { organizationId: orgId, name },
      });
    }
    const tagRecords = await prisma.clientTag.findMany({
      where: { organizationId: orgId, name: { in: parsed.data.tags } },
    });
    await prisma.companyTag.deleteMany({ where: { companyId: id } });
    await prisma.companyTag.createMany({
      data: tagRecords.map((t) => ({ companyId: id, tagId: t.id })),
    });
  }

  await recordActivity({
    summary: `Client updated: ${company.legalName}`,
    action: parsed.data.archive ? "client.archived" : "client.updated",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization!.id,
    companyId: company.id,
    entityType: "Company",
    entityId: company.id,
    metadata: parsed.data,
    ...requestMeta(request),
  });

  return jsonOk({ ok: true, client: { id: company.id, status: company.status, clientStatus: company.clientStatus } });
}
