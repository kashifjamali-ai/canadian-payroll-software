/**
 * Optional cleanup for fictional demo orphan employee drafts.
 *
 * Deletes employees that are still empty drafts (placeholder name, no SIN,
 * never included in a payroll item). Does NOT wipe the database.
 *
 * Usage:
 *   node scripts/cleanup-orphan-drafts.mjs --dry-run
 *   node scripts/cleanup-orphan-drafts.mjs --execute
 *
 * Requires DATABASE_URL (loads apps/web/.env.local if present).
 */

import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { PrismaClient, EmployeeStatus } from "@prisma/client";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

function loadEnv() {
  for (const rel of ["apps/web/.env.local", "apps/web/.env", ".env"]) {
    const p = resolve(root, rel);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].replace(/^"|"$/g, "");
      }
    }
  }
}

loadEnv();

const execute = process.argv.includes("--execute");
const dryRun = !execute;

const prisma = new PrismaClient();

async function main() {
  const candidates = await prisma.employee.findMany({
    where: {
      isDraft: true,
      status: EmployeeStatus.DRAFT,
      firstName: "Draft",
      lastName: "Employee",
      sinCiphertext: null,
      payrollItems: { none: {} },
    },
    select: {
      id: true,
      companyId: true,
      employeeNumber: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  console.log(`Found ${candidates.length} orphan empty draft(s).`);
  for (const c of candidates) {
    console.log(`- ${c.id} #${c.employeeNumber} company=${c.companyId} created=${c.createdAt.toISOString()}`);
  }

  if (dryRun) {
    console.log("\nDry run only. Re-run with --execute to delete these rows.");
    return;
  }

  if (candidates.length === 0) return;

  const result = await prisma.employee.deleteMany({
    where: { id: { in: candidates.map((c) => c.id) } },
  });
  console.log(`\nDeleted ${result.count} orphan draft(s).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
