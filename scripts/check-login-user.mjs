import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const email = (process.argv[2] || "avery.demo@example.test").toLowerCase();

const user = await prisma.user.findUnique({
  where: { email },
  include: { companyMemberships: true },
});

if (!user) {
  console.log("USER_MISSING");
} else {
  console.log("USER_FOUND");
  console.log("emailVerified=" + Boolean(user.emailVerifiedAt));
  console.log("mfaEnabled=" + user.mfaEnabled);
  console.log("memberships=" + user.companyMemberships.length);
  console.log(
    "passwordMatchesDemo1=" +
      (await bcrypt.compare("WageHubDemo1!", user.passwordHash)),
  );
}

const dir = path.join(process.cwd(), "storage", "email-dev");
try {
  const files = readdirSync(dir)
    .filter((f) => f.includes(email.replace(/[@.]/g, "_")) || f.includes("hotmail") || f.includes(email.split("@")[0]))
    .sort();
  const all = readdirSync(dir).filter((f) => f.endsWith(".txt")).sort();
  const latest = files.at(-1) || all.at(-1);
  if (latest) {
    const content = readFileSync(path.join(dir, latest), "utf8");
    const match = content.match(/Action URL:\n(.+)/);
    console.log("LATEST_EMAIL_FILE=" + latest);
    if (match) console.log("ACTION_URL=" + match[1].trim());
  } else {
    console.log("NO_EMAIL_FILES");
  }
} catch {
  console.log("NO_EMAIL_DIR");
}

await prisma.$disconnect();
