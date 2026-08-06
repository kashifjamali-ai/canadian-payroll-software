import { z } from "zod";
import { requireCsrf, requireApiUser } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { recordActivity } from "@/lib/activity";
import {
  hashPassword,
  passwordsMatch,
  validatePasswordStrength,
  verifyPassword,
} from "@/lib/auth/password";
import {
  getCurrentSessionRawToken,
  requestMeta,
  revokeOtherSessions,
} from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(12).max(200),
  confirmPassword: z.string().min(12).max(200),
});

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, session } = await requireApiUser();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid password data.");
  }

  if (!passwordsMatch(parsed.data.newPassword, parsed.data.confirmPassword)) {
    return jsonError("Password and confirmation do not match.");
  }

  const strengthError = validatePasswordStrength(parsed.data.newPassword);
  if (strengthError) {
    return jsonError(strengthError);
  }

  const user = await prisma.user.findUnique({ where: { id: session!.user.id } });
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const currentOk = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
  if (!currentOk) {
    return jsonError("Current password is incorrect.", 403);
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash },
  });

  const keepToken = await getCurrentSessionRawToken();
  await revokeOtherSessions(user.id, keepToken);

  const meta = requestMeta(request);
  await recordActivity({
    summary: "Password changed",
    action: "profile.password_changed",
    actorUserId: user.id,
    entityType: "User",
    entityId: user.id,
    ...meta,
  });

  return jsonOk({ ok: true });
}
