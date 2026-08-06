import { z } from "zod";
import { requireCsrf, requireApiUser } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { recordActivity } from "@/lib/activity";
import { absoluteUrl } from "@/lib/auth/app-url";
import { EMAIL_VERIFY_HOURS } from "@/lib/auth/constants";
import { generateToken, sha256 } from "@/lib/auth/crypto";
import { normalizeEmail } from "@/lib/auth/password";
import { requestMeta } from "@/lib/auth/session";
import { sendDevEmail } from "@/lib/email/dev-email";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  preferredName: z.string().trim().max(80).optional().nullable(),
  jobTitle: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  timezone: z.string().trim().max(80).optional(),
  preferredLocale: z.string().trim().max(20).optional(),
  newEmail: z.string().trim().email().max(200).optional(),
});

export async function GET() {
  const { error, session } = await requireApiUser();
  if (error) return error;

  const user = session!.user;
  return jsonOk({
    id: user.id,
    email: user.email,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    firstName: user.firstName,
    lastName: user.lastName,
    preferredName: user.preferredName,
    jobTitle: user.jobTitle,
    phone: user.phone,
    timezone: user.timezone,
    preferredLocale: user.preferredLocale,
    accountTypeIntent: user.accountTypeIntent,
    mfaEnabled: user.mfaEnabled,
  });
}

export async function PATCH(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, session } = await requireApiUser();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid profile data.");
  }

  const meta = requestMeta(request);
  const data: Record<string, unknown> = {};
  if (parsed.data.firstName !== undefined) data.firstName = parsed.data.firstName;
  if (parsed.data.lastName !== undefined) data.lastName = parsed.data.lastName;
  if (parsed.data.preferredName !== undefined) data.preferredName = parsed.data.preferredName;
  if (parsed.data.jobTitle !== undefined) data.jobTitle = parsed.data.jobTitle;
  if (parsed.data.phone !== undefined) data.phone = parsed.data.phone;
  if (parsed.data.timezone !== undefined) data.timezone = parsed.data.timezone;
  if (parsed.data.preferredLocale !== undefined) data.preferredLocale = parsed.data.preferredLocale;

  if (parsed.data.newEmail) {
    const newEmail = normalizeEmail(parsed.data.newEmail);
    if (newEmail === session!.user.emailNormalized) {
      return jsonError("That is already your email address.");
    }
    const taken = await prisma.user.findFirst({
      where: {
        OR: [{ email: newEmail }, { emailNormalized: newEmail }],
        NOT: { id: session!.user.id },
      },
    });
    if (taken) {
      return jsonError("That email is already in use.");
    }

    await prisma.pendingEmailChange.deleteMany({ where: { userId: session!.user.id } });
    const rawToken = generateToken(32);
    await prisma.pendingEmailChange.create({
      data: {
        userId: session!.user.id,
        newEmail,
        tokenHash: sha256(rawToken),
        expiresAt: new Date(Date.now() + EMAIL_VERIFY_HOURS * 60 * 60 * 1000),
      },
    });

    const locale = parsed.data.preferredLocale || session!.user.preferredLocale;
    const actionUrl = absoluteUrl(
      `/${locale}/account/profile?emailToken=${encodeURIComponent(rawToken)}`,
    );
    await sendDevEmail({
      to: newEmail,
      subject: "Confirm your new WageHub email",
      text: "Open the link to confirm your new email address.",
      actionUrl,
    });
  }

  const user = await prisma.user.update({
    where: { id: session!.user.id },
    data,
  });

  await recordActivity({
    summary: "Profile updated",
    action: "profile.updated",
    actorUserId: user.id,
    entityType: "User",
    entityId: user.id,
    metadata: parsed.data.newEmail ? { emailChangeRequested: true } : undefined,
    ...meta,
  });

  return jsonOk({
    ok: true,
    profile: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      preferredName: user.preferredName,
      jobTitle: user.jobTitle,
      phone: user.phone,
      timezone: user.timezone,
      preferredLocale: user.preferredLocale,
    },
    emailChangePending: Boolean(parsed.data.newEmail),
  });
}
