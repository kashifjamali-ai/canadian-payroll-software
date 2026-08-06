import { NextResponse } from "next/server";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { writeAuditLog } from "@/lib/audit";
import { verifyMfaCode } from "@/lib/auth/mfa";
import {
  clearMfaPendingCookie,
  createSession,
  getMfaPendingSession,
  requestMeta,
  revokeSessionByRawToken,
  setSessionCookie,
} from "@/lib/auth/session";
import { jsonError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  code: z.string().min(4).max(32),
});

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const pending = await getMfaPendingSession();
  if (!pending) {
    return jsonError("MFA session expired. Please sign in again.", 401);
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid authentication code.");
  }

  const ok = await verifyMfaCode(pending.session.userId, parsed.data.code);
  const meta = requestMeta(request);
  if (!ok) {
    await writeAuditLog({
      action: "auth.mfa_failed",
      actorUserId: pending.session.userId,
      ...meta,
    });
    return jsonError("Invalid authentication code.", 401);
  }

  await revokeSessionByRawToken(pending.rawToken);
  const rawSession = await createSession({
    userId: pending.session.userId,
    ...meta,
  });

  const membershipCount = await prisma.companyMembership.count({
    where: { userId: pending.session.userId },
  });

  const response = NextResponse.json({
    ok: true,
    needsCompany: membershipCount === 0,
  });
  clearMfaPendingCookie(response);
  setSessionCookie(response, rawSession);

  await writeAuditLog({
    action: "auth.mfa_success",
    actorUserId: pending.session.userId,
    ...meta,
  });

  return response;
}
