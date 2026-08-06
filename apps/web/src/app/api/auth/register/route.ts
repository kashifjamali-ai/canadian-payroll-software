import { OrganizationType } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { recordActivity } from "@/lib/activity";
import { absoluteUrl } from "@/lib/auth/app-url";
import { EMAIL_VERIFY_HOURS } from "@/lib/auth/constants";
import { generateToken, sha256 } from "@/lib/auth/crypto";
import {
  hashPassword,
  normalizeEmail,
  passwordsMatch,
  validatePasswordStrength,
} from "@/lib/auth/password";
import { rateLimit } from "@/lib/auth/rate-limit";
import { requestMeta } from "@/lib/auth/session";
import { sendDevEmail } from "@/lib/email/dev-email";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(200),
  password: z.string().min(12).max(200),
  confirmPassword: z.string().min(12).max(200),
  accountType: z.enum(["EMPLOYER", "ACCOUNTING_FIRM"]),
  locale: z.string().default("en-CA"),
});

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const limited = rateLimit(
    `register:${requestMeta(request).ipAddress || "unknown"}`,
    10,
    15 * 60 * 1000,
  );
  if (!limited.ok) {
    return jsonError("Too many registration attempts. Try again shortly.", 429);
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid registration details.");
  }

  if (!passwordsMatch(parsed.data.password, parsed.data.confirmPassword)) {
    return jsonError("Password and confirmation do not match.");
  }

  const strengthError = validatePasswordStrength(parsed.data.password);
  if (strengthError) {
    return jsonError(strengthError);
  }

  const email = normalizeEmail(parsed.data.email);
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { emailNormalized: email }] },
  });
  if (existing) {
    return jsonError("An account with this email already exists.");
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const accountTypeIntent =
    parsed.data.accountType === "ACCOUNTING_FIRM"
      ? OrganizationType.ACCOUNTING_FIRM
      : OrganizationType.EMPLOYER;

  const user = await prisma.user.create({
    data: {
      email,
      emailNormalized: email,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      passwordHash,
      preferredLocale: parsed.data.locale,
      accountTypeIntent,
    },
  });

  const rawToken = generateToken(32);
  await prisma.emailVerificationToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(rawToken),
      expiresAt: new Date(Date.now() + EMAIL_VERIFY_HOURS * 60 * 60 * 1000),
    },
  });

  const actionUrl = absoluteUrl(
    `/${parsed.data.locale}/verify-email?token=${encodeURIComponent(rawToken)}`,
  );

  await sendDevEmail({
    to: email,
    subject: "Verify your WageHub email",
    text: "Open the verification link to activate your WageHub account.",
    actionUrl,
  });

  const meta = requestMeta(request);
  await recordActivity({
    summary: "Account created",
    action: "auth.register",
    actorUserId: user.id,
    entityType: "User",
    entityId: user.id,
    metadata: { email, accountTypeIntent },
    ...meta,
  });

  return jsonOk({
    ok: true,
    message: "Account created. Check the Dev Email Viewer to verify.",
  });
}
