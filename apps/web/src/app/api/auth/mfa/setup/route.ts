import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { writeAuditLog } from "@/lib/audit";
import { confirmMfaSetup, disableMfa, startMfaSetup } from "@/lib/auth/mfa";
import { verifyPassword } from "@/lib/auth/password";
import { getSessionFromCookies, requestMeta } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return jsonError("Unauthorized", 401);
  }

  const setup = await startMfaSetup(session.user.id, session.user.email);
  return jsonOk({
    qrDataUrl: setup.qrDataUrl,
    manualSecret: setup.manualSecret,
    mfaEnabled: session.user.mfaEnabled,
  });
}

const confirmSchema = z.object({
  code: z.string().min(4).max(12),
});

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const session = await getSessionFromCookies();
  if (!session) {
    return jsonError("Unauthorized", 401);
  }

  const body = await request.json().catch(() => null);
  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid authentication code.");
  }

  const result = await confirmMfaSetup(session.user.id, parsed.data.code);
  if (!result.ok) {
    return jsonError(result.error);
  }

  await writeAuditLog({
    action: "auth.mfa_enabled",
    actorUserId: session.user.id,
    ...requestMeta(request),
  });

  return jsonOk({
    ok: true,
    backupCodes: result.backupCodes,
  });
}

const disableSchema = z.object({
  password: z.string().min(1).max(200),
});

export async function DELETE(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const session = await getSessionFromCookies();
  if (!session) {
    return jsonError("Unauthorized", 401);
  }

  const body = await request.json().catch(() => null);
  const parsed = disableSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Password is required to disable MFA.");
  }

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const passwordOk = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!passwordOk) {
    return jsonError("Incorrect password.", 403);
  }

  await disableMfa(session.user.id);
  await writeAuditLog({
    action: "auth.mfa_disabled",
    actorUserId: session.user.id,
    ...requestMeta(request),
  });

  return jsonOk({ ok: true });
}
