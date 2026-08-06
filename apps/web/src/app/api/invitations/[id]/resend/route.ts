import { InvitationStatus } from "@prisma/client";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { absoluteUrl } from "@/lib/auth/app-url";
import { generateToken, sha256 } from "@/lib/auth/crypto";
import { prisma } from "@/lib/prisma";
import { sendDevEmail } from "@/lib/email/dev-email";

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteParams) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;

  const { id } = await params;
  const invitation = await prisma.invitation.findUnique({ where: { id } });
  if (!invitation) {
    return jsonError("Invitation not found.", 404);
  }

  const orgOk =
    invitation.organizationId &&
    invitation.organizationId === ctx!.organization?.id;
  const companyOk =
    invitation.companyId &&
    ctx!.memberships.some((m) => m.companyId === invitation.companyId);
  if (!orgOk && !companyOk) {
    return jsonError("Forbidden", 403);
  }

  if (invitation.status !== InvitationStatus.PENDING) {
    return jsonError("Only pending invitations can be resent.");
  }

  const rawToken = generateToken(32);
  await prisma.invitation.update({
    where: { id },
    data: {
      tokenHash: sha256(rawToken),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  const locale = ctx!.user.preferredLocale;
  const actionUrl = absoluteUrl(
    `/${locale}/invitations/accept?token=${encodeURIComponent(rawToken)}`,
  );
  await sendDevEmail({
    to: invitation.email,
    subject: "WageHub invitation (resent)",
    text: "Your WageHub invitation has been resent.",
    actionUrl,
  });

  return jsonOk({ ok: true });
}
