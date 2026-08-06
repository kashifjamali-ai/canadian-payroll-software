import { NextResponse } from "next/server";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError } from "@/lib/api";
import { recordActivity } from "@/lib/activity";
import { normalizeEmail, verifyPassword } from "@/lib/auth/password";
import { rateLimit } from "@/lib/auth/rate-limit";
import {
  createMfaPendingSession,
  createSession,
  requestMeta,
  setMfaPendingCookie,
  setSessionCookie,
} from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const meta = requestMeta(request);
  const limited = rateLimit(
    `login:${meta.ipAddress || "unknown"}`,
    20,
    15 * 60 * 1000,
  );
  if (!limited.ok) {
    return jsonError("Too many sign-in attempts. Try again shortly.", 429);
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid login details.");
  }

  const email = normalizeEmail(parsed.data.email);
  const user = await prisma.user.findFirst({
    where: { OR: [{ email }, { emailNormalized: email }] },
  });

  const passwordOk =
    !!user && (await verifyPassword(parsed.data.password, user.passwordHash));

  if (!user || !passwordOk) {
    if (user) {
      await prisma.loginActivity.create({
        data: {
          userId: user.id,
          success: false,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
      });
    }
    await recordActivity({
      summary: "Sign-in failed",
      action: "auth.login_failed",
      metadata: { email },
      ...meta,
    });
    return jsonError("Invalid email or password.", 401);
  }

  if (!user.emailVerifiedAt) {
    return jsonError("Please verify your email before signing in.", 403, {
      code: "EMAIL_NOT_VERIFIED",
    });
  }

  if (user.mfaEnabled) {
    const pendingToken = await createMfaPendingSession({
      userId: user.id,
      ...meta,
    });
    const response = NextResponse.json({
      ok: true,
      mfaRequired: true,
    });
    setMfaPendingCookie(response, pendingToken);
    await recordActivity({
      summary: "MFA challenge started",
      action: "auth.mfa_challenge_started",
      actorUserId: user.id,
      ...meta,
    });
    return response;
  }

  // Session rotation: revoke older active sessions on fresh login.
  await prisma.session.updateMany({
    where: { userId: user.id, revokedAt: null, pendingMfaUserId: null },
    data: { revokedAt: new Date() },
  });

  const rawSession = await createSession({
    userId: user.id,
    ...meta,
  });

  await prisma.loginActivity.create({
    data: {
      userId: user.id,
      success: true,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    },
  });

  const membershipCount = await prisma.companyMembership.count({
    where: { userId: user.id },
  });
  const orgCount = await prisma.membership.count({ where: { userId: user.id } });

  const response = NextResponse.json({
    ok: true,
    mfaRequired: false,
    needsOnboarding: orgCount === 0,
    needsCompany: membershipCount === 0,
    accountTypeIntent: user.accountTypeIntent,
  });
  setSessionCookie(response, rawSession);

  await recordActivity({
    summary: "Signed in",
    action: "auth.login_success",
    actorUserId: user.id,
    organizationId: user.activeOrganizationId,
    companyId: user.activeCompanyId,
    ...meta,
  });

  return response;
}
