import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { sha256 } from "@/lib/auth/crypto";
import { requestMeta } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  token: z.string().min(10),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid verification token.");
  }

  const tokenHash = sha256(parsed.data.token);
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return jsonError("Verification link is invalid or expired.");
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);

  await writeAuditLog({
    action: "auth.email_verified",
    actorUserId: record.userId,
    entityType: "User",
    entityId: record.userId,
    ...requestMeta(request),
  });

  return jsonOk({ ok: true });
}
