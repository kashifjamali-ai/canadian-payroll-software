import {
  CompanyRole,
  InvitationStatus,
  InvitationTarget,
  OrgRole,
} from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { absoluteUrl } from "@/lib/auth/app-url";
import { generateToken, sha256 } from "@/lib/auth/crypto";
import { normalizeEmail } from "@/lib/auth/password";
import { requestMeta } from "@/lib/auth/session";
import { sendDevEmail } from "@/lib/email/dev-email";
import { prisma } from "@/lib/prisma";

const INVITE_PURPOSES = ["EMPLOYER_USER", "ACCOUNTANT_ACCESS", "FIRM_USER"] as const;

const createSchema = z.object({
  email: z.string().trim().email().max(200),
  target: z.enum(["ORGANIZATION", "COMPANY"]),
  orgRole: z.nativeEnum(OrgRole).optional(),
  companyRole: z.nativeEnum(CompanyRole).optional(),
  companyId: z.string().optional(),
  purpose: z.enum(INVITE_PURPOSES).optional(),
  clientIds: z.array(z.string()).optional(),
});

function parseClientIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === "string");
}

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;

  const orgId = ctx!.organization?.id;
  const companyId = ctx!.activeCompany?.id;

  const invitations = await prisma.invitation.findMany({
    where: {
      OR: [
        orgId ? { organizationId: orgId } : undefined,
        companyId ? { companyId } : undefined,
      ].filter(Boolean) as Array<{ organizationId?: string; companyId?: string }>,
      status: { in: [InvitationStatus.PENDING, InvitationStatus.ACCEPTED, InvitationStatus.REVOKED] },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return jsonOk({
    invitations: invitations.map((inv) => ({
      id: inv.id,
      email: inv.email,
      target: inv.target,
      status: inv.status,
      orgRole: inv.orgRole,
      companyRole: inv.companyRole,
      companyId: inv.companyId,
      organizationId: inv.organizationId,
      purpose: inv.purpose,
      clientIds: parseClientIds(inv.assignedClientIds),
      expiresAt: inv.expiresAt.toISOString(),
      createdAt: inv.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid invitation.");
  }

  const email = normalizeEmail(parsed.data.email);
  const target =
    parsed.data.target === "ORGANIZATION"
      ? InvitationTarget.ORGANIZATION
      : InvitationTarget.COMPANY;

  let purpose = parsed.data.purpose;
  if (!purpose) {
    purpose =
      target === InvitationTarget.ORGANIZATION ? "FIRM_USER" : "EMPLOYER_USER";
  }

  if (target === InvitationTarget.ORGANIZATION) {
    const permError = requirePermission(ctx!, "org.invite");
    if (permError) return permError;
    if (!ctx!.organization) {
      return jsonError("No active organization.", 404);
    }
  } else {
    const permError = requirePermission(ctx!, "company.invite");
    if (permError) return permError;
    const companyId = parsed.data.companyId || ctx!.activeCompany?.id;
    if (!companyId) {
      return jsonError("No company selected.", 400);
    }
  }

  let assignedClientIds: string[] | undefined;
  if (target === InvitationTarget.ORGANIZATION && parsed.data.clientIds?.length) {
    const orgId = ctx!.organization!.id;
    const authorized = await prisma.company.findMany({
      where: { organizationId: orgId, id: { in: parsed.data.clientIds } },
      select: { id: true },
    });
    assignedClientIds = authorized.map((c) => c.id);
  }

  const rawToken = generateToken(32);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const invitation = await prisma.invitation.create({
    data: {
      email,
      emailNormalized: email,
      target,
      organizationId:
        target === InvitationTarget.ORGANIZATION ? ctx!.organization!.id : undefined,
      companyId:
        target === InvitationTarget.COMPANY
          ? parsed.data.companyId || ctx!.activeCompany!.id
          : undefined,
      orgRole: parsed.data.orgRole,
      companyRole: parsed.data.companyRole,
      purpose,
      assignedClientIds: assignedClientIds ?? undefined,
      tokenHash: sha256(rawToken),
      expiresAt,
      invitedByUserId: ctx!.user.id,
    },
  });

  const locale = ctx!.user.preferredLocale;
  const actionUrl = absoluteUrl(
    `/${locale}/invitations/accept?token=${encodeURIComponent(rawToken)}`,
  );
  await sendDevEmail({
    to: email,
    subject: "WageHub invitation",
    text: "You have been invited to join WageHub.",
    actionUrl,
  });

  await recordActivity({
    summary: `Invitation sent to ${email}`,
    action: "invitation.sent",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId: invitation.companyId,
    entityType: "Invitation",
    entityId: invitation.id,
    ...requestMeta(request),
  });

  return jsonOk({ ok: true, invitationId: invitation.id });
}
