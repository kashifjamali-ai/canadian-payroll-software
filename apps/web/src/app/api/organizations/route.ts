import { OrganizationType, OrgRole } from "@prisma/client";
import { z } from "zod";
import { requireCsrf, requireApiUser } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  name: z.string().trim().min(2).max(200),
  type: z.enum(["EMPLOYER", "ACCOUNTING_FIRM"]),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().email().max(200).optional(),
  website: z.string().trim().max(200).optional(),
});

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, session } = await requireApiUser();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid organization details.");
  }

  const existing = await prisma.membership.findFirst({
    where: { userId: session!.user.id },
  });
  if (existing) {
    return jsonError("You already belong to an organization.", 409);
  }

  const orgType =
    parsed.data.type === "ACCOUNTING_FIRM"
      ? OrganizationType.ACCOUNTING_FIRM
      : OrganizationType.EMPLOYER;

  const meta = requestMeta(request);
  const organization = await prisma.organization.create({
    data: {
      name: parsed.data.name,
      type: orgType,
      phone: parsed.data.phone,
      email: parsed.data.email,
      website: parsed.data.website,
      memberships: {
        create: {
          userId: session!.user.id,
          role: OrgRole.ORG_ADMIN,
        },
      },
    },
  });

  await prisma.user.update({
    where: { id: session!.user.id },
    data: { activeOrganizationId: organization.id },
  });

  await recordActivity({
    summary: `Organization created (${orgType})`,
    action: "org.created",
    actorUserId: session!.user.id,
    organizationId: organization.id,
    entityType: "Organization",
    entityId: organization.id,
    metadata: { type: orgType },
    ...meta,
  });

  return jsonOk({
    ok: true,
    organization: {
      id: organization.id,
      name: organization.name,
      type: organization.type,
    },
  });
}
