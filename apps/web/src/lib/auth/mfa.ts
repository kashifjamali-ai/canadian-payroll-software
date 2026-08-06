import { generateSecret, generateSync, generateURI, verifySync } from "otplib";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret, generateToken, sha256 } from "./crypto";

export async function startMfaSetup(userId: string, email: string) {
  const secret = generateSecret();
  const otpauth = generateURI({
    issuer: "WageHub",
    label: email,
    secret,
  });
  const qrDataUrl = await QRCode.toDataURL(otpauth);

  await prisma.mfaSecret.upsert({
    where: { userId },
    create: {
      userId,
      secretCiphertext: encryptSecret(secret),
    },
    update: {
      secretCiphertext: encryptSecret(secret),
      enabledAt: null,
    },
  });

  return { qrDataUrl, manualSecret: secret };
}

export async function confirmMfaSetup(userId: string, code: string) {
  const record = await prisma.mfaSecret.findUnique({ where: { userId } });
  if (!record) {
    return { ok: false as const, error: "MFA setup not started." };
  }

  const secret = decryptSecret(record.secretCiphertext);
  const result = verifySync({ token: code.replace(/\s/g, ""), secret });
  if (!result.valid) {
    return { ok: false as const, error: "Invalid authentication code." };
  }

  const backupCodes = Array.from({ length: 8 }, () => generateToken(5).toUpperCase());

  await prisma.$transaction([
    prisma.mfaSecret.update({
      where: { userId },
      data: { enabledAt: new Date() },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { mfaEnabled: true },
    }),
    prisma.mfaBackupCode.deleteMany({ where: { userId } }),
    prisma.mfaBackupCode.createMany({
      data: backupCodes.map((codeValue) => ({
        userId,
        codeHash: sha256(codeValue),
      })),
    }),
  ]);

  return { ok: true as const, backupCodes };
}

export async function verifyMfaCode(userId: string, code: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { mfaSecret: true, mfaBackupCodes: true },
  });

  if (!user?.mfaEnabled || !user.mfaSecret?.enabledAt) {
    return false;
  }

  const secret = decryptSecret(user.mfaSecret.secretCiphertext);
  const result = verifySync({ token: code.replace(/\s/g, ""), secret });
  if (result.valid) {
    return true;
  }

  const backup = user.mfaBackupCodes.find(
    (item) => !item.usedAt && item.codeHash === sha256(code.trim().toUpperCase()),
  );
  if (!backup) {
    return false;
  }

  await prisma.mfaBackupCode.update({
    where: { id: backup.id },
    data: { usedAt: new Date() },
  });
  return true;
}

export async function disableMfa(userId: string) {
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { mfaEnabled: false } }),
    prisma.mfaSecret.deleteMany({ where: { userId } }),
    prisma.mfaBackupCode.deleteMany({ where: { userId } }),
  ]);
}

/** Helper for automated tests only — not exposed via API. */
export function generateTotpForSecret(secret: string) {
  return generateSync({ secret });
}
