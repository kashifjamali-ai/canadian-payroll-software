/**
 * Stage A + B foundation checks.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const base = process.env.APP_BASE_URL || "http://localhost:3000";
const stamp = Date.now();
const email = `foundation.ab.${stamp}@example.test`;
const accountantEmail = `foundation.acct.${stamp}@example.test`;
const password = "WageHubDemo1!A";
const jar = new Map();
let csrfToken = "";
let failures = 0;

function storeCookies(response) {
  const raw = response.headers.getSetCookie?.() || [];
  for (const item of raw) {
    const [pair] = item.split(";");
    const idx = pair.indexOf("=");
    if (idx > 0) jar.set(pair.slice(0, idx), pair.slice(idx + 1));
  }
}

function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function clearJar() {
  jar.clear();
  csrfToken = "";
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
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

function latestEmailActionUrl(filterEmail) {
  const dir = path.join(process.cwd(), "storage", "email-dev");
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".txt"))
    .sort();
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

async function bootstrapEmployer() {
  await api("/api/csrf");
  let result = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      email,
      password,
      confirmPassword: password,
      firstName: "Found",
      lastName: "Employer",
      accountType: "EMPLOYER",
    }),
  });
  if (!result.response.ok) throw new Error(`register ${JSON.stringify(result.data)}`);
  const actionUrl = latestEmailActionUrl(email);
  const token = new URL(actionUrl).searchParams.get("token");
  await api("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) });
  await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
  await api("/api/organizations", {
    method: "POST",
    body: JSON.stringify({ name: `Org ${stamp}`, type: "EMPLOYER" }),
  });
  result = await api("/api/companies", {
    method: "POST",
    body: JSON.stringify({ legalName: `Employer Co ${stamp}`, provinceCode: "SK" }),
  });
  if (!result.response.ok) throw new Error(`company ${JSON.stringify(result.data)}`);
}

async function main() {
  console.log(`Using base URL ${base}`);
  await bootstrapEmployer();

  let result = await api("/api/employees/draft", {
    method: "POST",
    body: "{}",
    headers: { "Idempotency-Key": `ab-a-${stamp}` },
  });
  const draftA = result.data.employee?.id;
  result.response.ok && draftA ? pass("draft-create") : fail("draft-create", JSON.stringify(result.data));

  result = await api("/api/employees/draft", {
    method: "POST",
    body: "{}",
    headers: { "Idempotency-Key": `ab-b-${stamp}` },
  });
  const draftB = result.data.employee?.id;
  draftB === draftA || result.data.resumed === true
    ? pass("draft-no-duplicate-empty")
    : fail("draft-no-duplicate-empty", `${draftA} vs ${draftB} resumed=${result.data.resumed}`);

  const idem = `ab-idem-${stamp}`;
  result = await api("/api/employees/draft", {
    method: "POST",
    body: "{}",
    headers: { "Idempotency-Key": idem },
  });
  const firstId = result.data.employee?.id;
  result = await api("/api/employees/draft", {
    method: "POST",
    body: "{}",
    headers: { "Idempotency-Key": idem },
  });
  result.response.ok && result.data.employee?.id === firstId
    ? pass("idempotent-draft-replay")
    : fail("idempotent-draft-replay", JSON.stringify(result.data));

  result = await api("/api/employees");
  const listed = result.data.employees || [];
  !listed.some((e) => e.id === draftA || e.isDraft)
    ? pass("draft-not-in-default-list")
    : fail("draft-not-in-default-list", "draft visible");

  result = await api("/api/payroll/hours");
  const active = result.data.activeEmployees || [];
  !active.some((e) => e.id === draftA)
    ? pass("draft-not-in-payroll-entry")
    : fail("draft-not-in-payroll-entry");

  result = await api("/api/payroll/current");
  const status = result.data.payRun?.status;
  const banned = ["HOURS_ENTRY", "FINALIZED", "PAID"];
  status && !banned.includes(status)
    ? pass("domain-status-no-legacy-terms")
    : fail("domain-status-no-legacy-terms", String(status));
  result.data.payRun?.totalNet == null
    ? pass("no-fake-net-on-current")
    : fail("no-fake-net-on-current", String(result.data.payRun?.totalNet));

  // Logout without CSRF rejected
  result = await api("/api/auth/logout", {
    method: "POST",
    body: "{}",
    skipCsrf: true,
    headers: { "x-csrf-token": "invalid" },
  });
  result.response.status === 403
    ? pass("logout-csrf-enforced")
    : fail("logout-csrf-enforced", String(result.response.status));

  // Accountant selector ↔ clients consistency
  clearJar();
  await api("/api/csrf");
  result = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      email: accountantEmail,
      password,
      confirmPassword: password,
      firstName: "Found",
      lastName: "Accountant",
      accountType: "ACCOUNTING_FIRM",
    }),
  });
  if (!result.response.ok) throw new Error(`acct register ${JSON.stringify(result.data)}`);
  const acctToken = new URL(latestEmailActionUrl(accountantEmail)).searchParams.get("token");
  await api("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ token: acctToken }) });
  await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: accountantEmail, password }),
  });
  await api("/api/organizations", {
    method: "POST",
    body: JSON.stringify({ name: `Firm ${stamp}`, type: "ACCOUNTING_FIRM" }),
  });
  result = await api("/api/clients", {
    method: "POST",
    body: JSON.stringify({
      legalName: `Client A ${stamp}`,
      provinceCode: "AB",
      businessNumber: "123456789",
      craPayrollAccount: "123456789RP0001",
    }),
  });
  const clientA = result.data.client?.id;
  result = await api("/api/clients", {
    method: "POST",
    body: JSON.stringify({
      legalName: `Client B ${stamp}`,
      provinceCode: "ON",
      businessNumber: "987654321",
      craPayrollAccount: "987654321RP0001",
    }),
  });
  const clientB = result.data.client?.id;

  result = await api("/api/clients");
  const clientIds = (result.data.clients || []).map((c) => c.id).sort();
  result = await api("/api/companies");
  const companyIds = (result.data.companies || result.data.memberships || [])
    .map((c) => c.id || c.companyId || c.company?.id)
    .filter(Boolean)
    .sort();

  // Prefer memberships from /api/me if companies shape differs
  const me = await api("/api/me");
  const meCompanyIds = (me.data.memberships || me.data.companies || [])
    .map((m) => m.companyId || m.company?.id || m.id)
    .filter(Boolean)
    .sort();

  const selectorIds = companyIds.length ? companyIds : meCompanyIds;
  JSON.stringify(clientIds) === JSON.stringify(selectorIds) &&
  clientIds.includes(clientA) &&
  clientIds.includes(clientB)
    ? pass("accountant-clients-selector-consistent")
    : fail(
        "accountant-clients-selector-consistent",
        `clients=${JSON.stringify(clientIds)} selector=${JSON.stringify(selectorIds)}`,
      );

  const i18n = spawnSync("npm", ["run", "i18n:check"], { encoding: "utf8", shell: true });
  i18n.status === 0 ? pass("i18n-check") : fail("i18n-check", i18n.stderr || i18n.stdout);

  if (failures) {
    console.error(`\n${failures} Stage A/B check(s) failed.`);
    process.exit(1);
  }
  console.log("\nStage A/B foundation checks passed.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
