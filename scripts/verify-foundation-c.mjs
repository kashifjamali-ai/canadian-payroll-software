/**
 * Stage C: payroll transitions, snapshot/lock, draft edit, Punjabi quality.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { PrismaClient, PayRunStatus } from "@prisma/client";

const base = process.env.APP_BASE_URL || "http://localhost:3000";
const stamp = Date.now();
const email = `foundation.c.${stamp}@example.test`;
const password = "WageHubDemo1!A";
const jar = new Map();
let csrfToken = "";
let failures = 0;
const prisma = new PrismaClient();

function storeCookies(response) {
  for (const item of response.headers.getSetCookie?.() || []) {
    const [pair] = item.split(";");
    const idx = pair.indexOf("=");
    if (idx > 0) jar.set(pair.slice(0, idx), pair.slice(idx + 1));
  }
}
function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}
async function api(pathname, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
    ...(jar.size ? { Cookie: cookieHeader() } : {}),
  };
  if (csrfToken && options.method && options.method !== "GET" && !options.skipCsrf) {
    headers["x-csrf-token"] = csrfToken;
  }
  const response = await fetch(`${base}${pathname}`, { ...options, headers });
  storeCookies(response);
  if (jar.has("wagehub_csrf")) csrfToken = jar.get("wagehub_csrf");
  return { response, data: await response.json().catch(() => ({})) };
}
function latestEmailActionUrl(filterEmail) {
  const dir = path.join(process.cwd(), "storage", "email-dev");
  const files = readdirSync(dir).filter((f) => f.endsWith(".txt")).sort();
  for (let i = files.length - 1; i >= 0; i -= 1) {
    const content = readFileSync(path.join(dir, files[i]), "utf8");
    if (filterEmail && !content.includes(filterEmail)) continue;
    const match = content.match(/Action URL:\n(.+)/);
    if (match) return match[1].trim();
  }
  throw new Error(`No action URL for ${filterEmail}`);
}
function pass(name) {
  console.log(`PASS: ${name}`);
}
function fail(name, detail) {
  failures += 1;
  console.error(`FAIL: ${name} — ${detail}`);
}
/** Checksum-valid 9-digit SIN starting with 1–7 (test use only). */
function generateValidTestSin(seed = 1) {
  const prefix = String(Math.min(6, Math.max(1, seed))).padStart(1, "0");
  const body = String(10000000 + ((seed * 7919) % 89999999)).slice(0, 8);
  const base = `${prefix}${body}`.slice(0, 8);
  for (let check = 0; check <= 9; check += 1) {
    const digits = `${base}${check}`;
    let sum = 0;
    for (let i = 0; i < 9; i += 1) {
      let n = Number(digits[i]);
      if (i % 2 === 1) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
    }
    if (sum % 10 === 0 && digits[0] !== "0" && digits[0] !== "8" && digits[0] !== "9") {
      return digits;
    }
  }
  throw new Error("Could not generate valid test SIN");
}
function flat(obj, prefix = "") {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) out.push(...flat(v, p));
    else out.push([p, String(v)]);
  }
  return out;
}

async function bootstrap() {
  await api("/api/csrf");
  let result = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      email,
      password,
      confirmPassword: password,
      firstName: "Stage",
      lastName: "Charlie",
      accountType: "EMPLOYER",
    }),
  });
  if (!result.response.ok) throw new Error(`register ${JSON.stringify(result.data)}`);
  const token = new URL(latestEmailActionUrl(email)).searchParams.get("token");
  await api("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) });
  await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
  await api("/api/organizations", {
    method: "POST",
    body: JSON.stringify({ name: `Org C ${stamp}`, type: "EMPLOYER" }),
  });
  result = await api("/api/companies", {
    method: "POST",
    body: JSON.stringify({ legalName: `Co C ${stamp}`, provinceCode: "SK" }),
  });
  if (!result.response.ok) throw new Error(`company ${JSON.stringify(result.data)}`);
}

async function createActiveEmployee() {
  const sin = generateValidTestSin((stamp % 6) + 1);
  let result = await api("/api/employees/draft", { method: "POST", body: "{}" });
  const id = result.data.employee?.id;
  if (!id) throw new Error(`draft ${JSON.stringify(result.data)}`);

  result = await api(`/api/employees/${id}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "personal",
      payload: { firstName: "Pay", lastName: "Worker", sin, provinceCode: "SK" },
    }),
  });
  if (!result.response.ok) throw new Error(`personal ${JSON.stringify(result.data)}`);

  result = await api(`/api/employees/${id}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "employment",
      payload: {
        positionTitle: "Tech",
        hireDate: new Date().toISOString(),
        status: "ACTIVE",
        employmentType: "FULL_TIME",
      },
    }),
  });
  if (!result.response.ok) throw new Error(`employment ${JSON.stringify(result.data)}`);

  result = await api(`/api/employees/${id}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "compensation",
      payload: { payType: "HOURLY", hourlyRate: 30, defaultRegularHours: 40 },
    }),
  });
  if (!result.response.ok) throw new Error(`compensation ${JSON.stringify(result.data)}`);

  result = await api(`/api/employees/${id}/finalize`, { method: "POST", body: "{}" });
  if (!result.response.ok) throw new Error(`finalize ${JSON.stringify(result.data)}`);
  return id;
}

function hoursPayload(employeeId, hours, submitForReview = false) {
  return {
    submitForReview,
    items: [
      {
        employeeId,
        regularHours: hours,
        overtimeHours: 0,
        vacationHours: 0,
        statHolidayHours: 0,
        sickHours: 0,
        bonusAmount: 0,
        commissionAmount: 0,
        pieceUnits: 0,
        miles: 0,
        expenseReimbursement: 0,
        otherIncome: 0,
        deductionAmount: 0,
        benefitAmount: 0,
      },
    ],
  };
}

async function main() {
  console.log(`Using base URL ${base}`);

  const i18n = spawnSync("npm", ["run", "i18n:check"], { encoding: "utf8", shell: true });
  i18n.status === 0 ? pass("i18n-key-parity") : fail("i18n-key-parity", i18n.stderr || i18n.stdout);

  const en = JSON.parse(readFileSync("packages/i18n/src/messages/en-CA.json", "utf8"));
  const pa = JSON.parse(readFileSync("packages/i18n/src/messages/pa-Guru-CA.json", "utf8"));
  const enPairs = flat(en);
  const paMap = new Map(flat(pa));
  let identical = 0;
  let gurmukhi = 0;
  const allow = new Set(["WageHub", "FigureTax", "CAD", "CRA", "SIN", "TD1", "CPP", "EI", "MFA", "PDF", "CSV", "Excel", "—", "English", "简体中文"]);
  for (const [k, ev] of enPairs) {
    const pv = paMap.get(k);
    if (pv === ev && !allow.has(ev) && ev.length > 2) identical += 1;
    if (pv && /[\u0A00-\u0A7F]/.test(pv)) gurmukhi += 1;
  }
  identical < 80
    ? pass(`punjabi-not-english-copy (${identical})`)
    : fail("punjabi-not-english-copy", `${identical} identical`);
  gurmukhi > 400
    ? pass(`punjabi-gurmukhi-coverage (${gurmukhi})`)
    : fail("punjabi-gurmukhi-coverage", String(gurmukhi));

  await bootstrap();

  for (const route of [
    "/pa-Guru-CA/dashboard",
    "/pa-Guru-CA/employees",
    "/pa-Guru-CA/payroll",
    "/pa-Guru-CA/payroll/enter",
    "/pa-Guru-CA/payroll/review",
    "/pa-Guru-CA/clients",
  ]) {
    const res = await fetch(`${base}${route}`, {
      headers: { Cookie: cookieHeader() },
      redirect: "manual",
    });
    const html = await res.text();
    // Strip Next/RSC payloads — internal role enums may appear in flight data.
    const visible = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/self\.__next_f\.push\([\s\S]*?<\/script>/gi, " ");
    // Customer-facing DB/domain enums must not appear in visible chrome.
    const banned = ["HOURS_ENTRY", "FINALIZED", ">PAID<", "PROCESSING"];
    const hit = banned.find((b) => visible.includes(b));
    const hasGurmukhi = /[\u0A00-\u0A7F]/.test(visible);
    res.status < 400 && !hit && hasGurmukhi
      ? pass(`punjabi-route:${route}`)
      : fail(
          `punjabi-route:${route}`,
          `status=${res.status} hit=${hit || "none"} gurmukhi=${hasGurmukhi}`,
        );
  }

  const employeeId = await createActiveEmployee();
  let result = await api("/api/payroll/hours");
  const payRunId = result.data.payRunId;

  result = await api("/api/payroll/hours", {
    method: "POST",
    body: JSON.stringify(hoursPayload(employeeId, 40)),
  });
  result.response.ok ? pass("draft-save-1") : fail("draft-save-1", JSON.stringify(result.data));

  result = await api("/api/payroll/hours", {
    method: "POST",
    body: JSON.stringify(hoursPayload(employeeId, 36)),
  });
  result.response.ok ? pass("draft-save-2") : fail("draft-save-2", JSON.stringify(result.data));
  const itemCount = await prisma.payrollItem.count({ where: { payRunId } });
  itemCount === 1 ? pass("draft-no-duplicate-rows") : fail("draft-no-duplicate-rows", String(itemCount));

  result = await api("/api/payroll/hours", {
    method: "POST",
    body: JSON.stringify(hoursPayload(employeeId, 40, true)),
  });
  result.response.ok ? pass("transition-enter-to-review") : fail("transition-enter-to-review", JSON.stringify(result.data));

  result = await api("/api/payroll/review");
  result.data.payRun?.status === "REVIEW"
    ? pass("domain-status-review")
    : fail("domain-status-review", String(result.data.payRun?.status));
  Array.isArray(result.data.warnings) ? pass("review-warnings") : fail("review-warnings");

  result = await api("/api/payroll/review", {
    method: "POST",
    body: JSON.stringify({
      action: "approve",
      expectedVersion: result.data.payRun?.version,
    }),
  });
  result.response.ok && result.data.payRun?.status === "COMPLETED"
    ? pass("transition-review-to-completed")
    : fail("transition-review-to-completed", JSON.stringify(result.data));

  const number = result.data.payrollNumber || result.data.payRun?.payrollNumber;
  /^PR-\d{4}-\d{6}$/.test(String(number))
    ? pass("payroll-number-format")
    : fail("payroll-number-format", String(number));

  const dbRun = await prisma.payRun.findUnique({ where: { id: payRunId } });
  dbRun?.status === PayRunStatus.FINALIZED && dbRun.snapshotJson
    ? pass("snapshot-persisted")
    : fail("snapshot-persisted", `status=${dbRun?.status}`);

  const itemsBefore = await prisma.payrollItem.findMany({
    where: { payRunId },
    orderBy: { id: "asc" },
  });

  // Hours POST after complete opens a *new* period/run — must not mutate the locked run.
  result = await api("/api/payroll/hours", {
    method: "POST",
    body: JSON.stringify(hoursPayload(employeeId, 10)),
  });
  const newPayRunId = result.data?.payRunId || result.data?.payRun?.id;
  const itemsAfter = await prisma.payrollItem.findMany({
    where: { payRunId },
    orderBy: { id: "asc" },
  });
  const lockedUntouched =
    JSON.stringify(itemsAfter.map((i) => ({ id: i.id, h: Number(i.regularHours) }))) ===
    JSON.stringify(itemsBefore.map((i) => ({ id: i.id, h: Number(i.regularHours) })));
  const differentRun = !newPayRunId || newPayRunId !== payRunId;
  lockedUntouched && differentRun
    ? pass("completed-payroll-immutable")
    : fail(
        "completed-payroll-immutable",
        `lockedUntouched=${lockedUntouched} differentRun=${differentRun} new=${newPayRunId}`,
      );

  const dbRun2 = await prisma.payRun.findUnique({ where: { id: payRunId } });
  dbRun2?.status === PayRunStatus.FINALIZED &&
  JSON.stringify(dbRun2?.snapshotJson) === JSON.stringify(dbRun?.snapshotJson)
    ? pass("snapshot-immutable")
    : fail("snapshot-immutable", `status=${dbRun2?.status}`);

  if (failures) {
    console.error(`\n${failures} Stage C check(s) failed.`);
    process.exitCode = 1;
  } else {
    console.log("\nStage C foundation checks passed.");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
