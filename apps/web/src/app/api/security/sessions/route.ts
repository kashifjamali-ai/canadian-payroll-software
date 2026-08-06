import { requireApiUser } from "@/lib/api-guard";
import { jsonOk } from "@/lib/api";
import { sha256 } from "@/lib/auth/crypto";
import { getCurrentSessionRawToken } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { error, session } = await requireApiUser();
  if (error) return error;

  const currentRaw = await getCurrentSessionRawToken();
  const currentHash = currentRaw ? sha256(currentRaw) : null;

  const sessions = await prisma.session.findMany({
    where: {
      userId: session!.user.id,
      revokedAt: null,
      pendingMfaUserId: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  return jsonOk({
    sessions: sessions.map((s) => ({
      id: s.id,
      createdAt: s.createdAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      current: currentHash ? s.tokenHash === currentHash : false,
    })),
  });
}
