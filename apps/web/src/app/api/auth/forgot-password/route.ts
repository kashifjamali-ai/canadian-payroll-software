import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { recordActivity } from "@/lib/activity";
import { absoluteUrl } from "@/lib/auth/app-url";
import { PASSWORD_RESET_HOURS } from "@/lib/auth/constants";
import { generateToken, sha256 } from "@/lib/auth/crypto";
import { normalizeEmail } from "@/lib/auth/password";
import { rateLimit } from "@/lib/auth/rate-limit";
import { requestMeta } from "@/lib/auth/session";
import { sendDevEmail } from "@/lib/email/dev-email";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  email: z.string().trim().email(),
  locale: z.string().default("en-CA"),
});

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const meta = requestMeta(request);
  const limited = rateLimit(
    `forgot:${meta.ipAddress || "unknown"}`,
    10,
    15 * 60 * 1000,
  );
  if (!limited.ok) {
    return jsonError("Too many reset requests. Try again shortly.", 429);
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid email.");
  }

  const email = normalizeEmail(parsed.data.email);
  const user = await prisma.user.findFirst({
    where: { OR: [{ email }, { emailNormalized: email }] },
  });

  // Generic response — do not reveal account existence.
  if (user) {
    await prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    const rawToken = generateToken(32);
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(rawToken),
        expiresAt: new Date(Date.now() + PASSWORD_RESET_HOURS * 60 * 60 * 1000),
      },
    });

    const actionUrl = absoluteUrl(
      `/${parsed.data.locale}/reset-password?token=${encodeURIComponent(rawToken)}`,
    );

    await sendDevEmail({
      to: email,
      subject: "Reset your WageHub password",
      text: "Open the reset link to choose a new password.",
      actionUrl,
    });

    await recordActivity({
      summary: "Password reset requested",
      action: "auth.password_reset_requested",
      actorUserId: user.id,
      ...meta,
    });
  }

  return jsonOk({
    ok: true,
    message: "If an account exists, a reset link was saved to the Dev Email Viewer.",
  });
}
