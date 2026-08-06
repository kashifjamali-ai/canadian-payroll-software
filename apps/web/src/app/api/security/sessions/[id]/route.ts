import { requireCsrf, requireApiUser } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { recordActivity } from "@/lib/activity";
import { getCurrentSessionRawToken, requestMeta } from "@/lib/auth/session";
import { sha256 } from "@/lib/auth/crypto";
import { prisma } from "@/lib/prisma";

type RouteParams = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, { params }: RouteParams) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, session } = await requireApiUser();
  if (error) return error;

  const { id } = await params;
  const target = await prisma.session.findFirst({
    where: { id, userId: session!.user.id, revokedAt: null },
  });
  if (!target) {
    return jsonError("Session not found.", 404);
  }

  const currentRaw = await getCurrentSessionRawToken();
  const currentHash = currentRaw ? sha256(currentRaw) : null;
  if (currentHash && target.tokenHash === currentHash) {
    return jsonError("Cannot revoke your current session.", 400);
  }

  await prisma.session.update({
    where: { id: target.id },
    data: { revokedAt: new Date() },
  });

  await recordActivity({
    summary: "Session revoked",
    action: "security.session_revoked",
    actorUserId: session!.user.id,
    entityType: "Session",
    entityId: target.id,
    ...requestMeta(request),
  });

  return jsonOk({ ok: true });
}
