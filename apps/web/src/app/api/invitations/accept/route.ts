import { CompanyRole, InvitationStatus } from "@prisma/client";
import { z } from "zod";
import { requireCsrf, requireApiUser } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { recordActivity } from "@/lib/activity";
import { sha256 } from "@/lib/auth/crypto";
import { rateLimit } from "@/lib/auth/rate-limit";
import { requestMeta } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const acceptGetSchema = z.object({
  token: z.string().min(10),
});

function parseClientIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === "string");
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limited = rateLimit(`invite-accept-get:${ip}`, 30, 15 * 60 * 1000);
  if (!limited.ok) {
    return jsonError("Too many attempts. Try again later.", 429);
  }

  const parsed = acceptGetSchema.safeParse({ token: url.searchParams.get("token") });
  if (!parsed.success) {
    return jsonError("Invalid token.");
  }

  const invitation = await prisma.invitation.findFirst({
    where: {
      tokenHash: sha256(parsed.data.token),
      status: InvitationStatus.PENDING,
      expiresAt: { gt: new Date() },
    },
    include: { organization: true, company: true },
  });

  if (!invitation) {
    return jsonError("Invitation not found or expired.", 404);
  }

  const clientIds = parseClientIds(invitation.assignedClientIds);
  const clients =
    clientIds.length > 0
      ? await prisma.company.findMany({
          where: { id: { in: clientIds } },
          select: { id: true, legalName: true },
        })
      : [];

  return jsonOk({
    invitation: {
      id: invitation.id,
      email: invitation.email,
      target: invitation.target,
      purpose: invitation.purpose,
      orgRole: invitation.orgRole,
      companyRole: invitation.companyRole,
      organizationName: invitation.organization?.name,
      companyName: invitation.company?.legalName,
      clientNames: clients.map((c) => c.legalName),
      expiresAt: invitation.expiresAt.toISOString(),
    },
  });
}

const acceptPostSchema = z.object({
  token: z.string().min(10),
});

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, session } = await requireApiUser();
  if (error) return error;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limited = rateLimit(
    `invite-accept-post:${session!.user.id}:${ip}`,
    10,
    15 * 60 * 1000,
  );
  if (!limited.ok) {
    return jsonError("Too many attempts. Try again later.", 429);
  }

  const body = await request.json().catch(() => null);
  const parsed = acceptPostSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid token.");
  }

  const invitation = await prisma.invitation.findFirst({
    where: {
      tokenHash: sha256(parsed.data.token),
      status: InvitationStatus.PENDING,
      expiresAt: { gt: new Date() },
    },
    include: { invitedBy: true },
  });

  if (!invitation) {
    return jsonError("Invitation not found or expired.", 404);
  }

  if (invitation.emailNormalized !== session!.user.emailNormalized) {
    return jsonError("This invitation was sent to a different email address.", 403);
  }

  const assignedClientIds = parseClientIds(invitation.assignedClientIds);

  await prisma.$transaction(async (tx) => {
    if (invitation.target === "ORGANIZATION" && invitation.organizationId) {
      await tx.membership.upsert({
        where: {
          userId_organizationId: {
            userId: session!.user.id,
            organizationId: invitation.organizationId,
          },
        },
        update: { role: invitation.orgRole || "ORG_STAFF" },
        create: {
          userId: session!.user.id,
          organizationId: invitation.organizationId,
          role: invitation.orgRole || "ORG_STAFF",
        },
      });
      await tx.user.update({
        where: { id: session!.user.id },
        data: { activeOrganizationId: invitation.organizationId },
      });

      if (assignedClientIds.length > 0) {
        const authorized = await tx.company.findMany({
          where: {
            organizationId: invitation.organizationId,
            id: { in: assignedClientIds },
          },
          select: { id: true },
        });
        for (const company of authorized) {
          await tx.companyMembership.upsert({
            where: {
              userId_companyId: {
                userId: session!.user.id,
                companyId: company.id,
              },
            },
            update: { role: CompanyRole.COMPANY_ADMIN },
            create: {
              userId: session!.user.id,
              companyId: company.id,
              role: CompanyRole.COMPANY_ADMIN,
            },
          });
        }
      }
    }

    if (invitation.companyId) {
      await tx.companyMembership.upsert({
        where: {
          userId_companyId: {
            userId: session!.user.id,
            companyId: invitation.companyId,
          },
        },
        update: { role: invitation.companyRole || "COMPANY_VIEWER" },
        create: {
          userId: session!.user.id,
          companyId: invitation.companyId,
          role: invitation.companyRole || "COMPANY_VIEWER",
        },
      });
      await tx.user.update({
        where: { id: session!.user.id },
        data: { activeCompanyId: invitation.companyId },
      });
    }

    await tx.invitation.update({
      where: { id: invitation.id },
      data: { status: InvitationStatus.ACCEPTED, acceptedAt: new Date() },
    });
  });

  await recordActivity({
    summary: "Invitation accepted",
    action: "invitation.accepted",
    actorUserId: session!.user.id,
    organizationId: invitation.organizationId,
    companyId: invitation.companyId,
    entityType: "Invitation",
    entityId: invitation.id,
    notifyUserId: invitation.invitedByUserId,
    notificationKind: "INVITATION_ACCEPTED",
    notificationTitle: "Invitation accepted",
    notificationBody: `${session!.user.firstName} ${session!.user.lastName} accepted your invitation.`,
    notificationHref: invitation.companyId ? "/company-settings" : "/organization-settings",
    ...requestMeta(request),
  });

  return jsonOk({ ok: true });
}
