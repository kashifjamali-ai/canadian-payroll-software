import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { recordActivity } from "@/lib/activity";
import { sha256 } from "@/lib/auth/crypto";
import {
  hashPassword,
  passwordsMatch,
  validatePasswordStrength,
} from "@/lib/auth/password";
import { rateLimit } from "@/lib/auth/rate-limit";
import { requestMeta } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  token: z.string().min(10),
  password: z.string().min(12).max(200),
  confirmPassword: z.string().min(12).max(200),
});

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const meta = requestMeta(request);
  const limited = rateLimit(
    `reset:${meta.ipAddress || "unknown"}`,
    20,
    15 * 60 * 1000,
  );
  if (!limited.ok) {
    return jsonError("Too many reset attempts. Try again shortly.", 429);
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid reset request.");
  }

  if (!passwordsMatch(parsed.data.password, parsed.data.confirmPassword)) {
    return jsonError("Password and confirmation do not match.");
  }

  const strengthError = validatePasswordStrength(parsed.data.password);
  if (strengthError) {
    return jsonError(strengthError);
  }

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: sha256(parsed.data.token) },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return jsonError("Reset link is invalid or expired.");
  }

  const passwordHash = await hashPassword(parsed.data.password);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.updateMany({
      where: { userId: record.userId, usedAt: null, id: { not: record.id } },
      data: { usedAt: new Date() },
    }),
    prisma.session.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordActivity({
    summary: "Password reset completed",
    action: "auth.password_reset_completed",
    actorUserId: record.userId,
    entityType: "User",
    entityId: record.userId,
    ...meta,
  });

  return jsonOk({ ok: true });
}
