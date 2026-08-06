import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";

export type DevEmailMessage = {
  to: string;
  subject: string;
  text: string;
  actionUrl?: string;
};

/**
 * Local development email adapter.
 * Stores messages in DB (for viewer) and storage/email-dev files.
 * Never logs passwords or secrets.
 */
export async function sendDevEmail(message: DevEmailMessage): Promise<void> {
  await prisma.devEmailMessage.create({
    data: {
      toEmail: message.to,
      subject: message.subject,
      bodyText: message.text,
      actionUrl: message.actionUrl,
    },
  });

  const root = path.join(process.cwd(), "..", "..", "storage", "email-dev");
  await mkdir(root, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const safeTo = message.to.replace(/[^a-zA-Z0-9._-]/g, "_");
  const filePath = path.join(root, `${stamp}_${safeTo}.txt`);
  const body = [
    `To: ${message.to}`,
    `Subject: ${message.subject}`,
    `CreatedAt: ${new Date().toISOString()}`,
    "",
    message.text,
    message.actionUrl ? `\nAction URL:\n${message.actionUrl}` : "",
    "",
  ].join("\n");
  await writeFile(filePath, body, "utf8");
  console.info(`[dev-email] ${message.subject} → ${message.to}`);
  if (message.actionUrl) {
    console.info(`[dev-email] Action URL available in Dev Email Viewer`);
  }
}
