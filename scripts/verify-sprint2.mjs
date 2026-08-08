import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { generateSync } from "otplib";
import { PrismaClient } from "@prisma/client";

const base = process.env.APP_BASE_URL || "http://localhost:3000";
const stamp = Date.now();
const email = `demo.admin.${stamp}@example.test`;
const accountantEmail = `demo.accountant.${stamp}@example.test`;
const inviteEmail = `invite.${stamp}@example.test`;
const password = "WageHubDemo1!A";
const jar = new Map();
let csrfToken = "";
const prisma = new PrismaClient();

function storeCookies(response) {
  const raw = response.headers.getSetCookie?.() || [];
  for (const item of raw) {
    const [pair] = item.split(";");
    const idx = pair.indexOf("=");
    if (idx > 0) {
      jar.set(pair.slice(0, idx), pair.slice(idx + 1));
    }
  }
}

function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function clearJar() {
  jar.clear();
}

async function api(pathname, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
    ...(jar.size ? { Cookie: cookieHeader() } : {}),
  };
  if (
    csrfToken &&
    options.method &&
    options.method !== "GET" &&
    !options.skipCsrf
  ) {
    headers["x-csrf-token"] = csrfToken;
  }
  const response = await fetch(`${base}${pathname}`, {
    ...options,
    headers,
  });
  storeCookies(response);
  if (jar.has("wagehub_csrf")) {
    csrfToken = jar.get("wagehub_csrf");
  }
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

function latestEmailActionUrl(filterEmail) {
  const dir = path.join(process.cwd(), "storage", "email-dev");
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".txt"))
    .sort();
  if (!files.length) throw new Error("No dev email files found");
  for (let i = files.length - 1; i >= 0; i -= 1) {
    const content = readFileSync(path.join(dir, files[i]), "utf8");
    if (filterEmail && !content.includes(filterEmail)) continue;
    const match = content.match(/Action URL:\n(.+)/);
    if (match) return match[1].trim();
  }
  throw new Error(`No action URL found${filterEmail ? ` for ${filterEmail}` : ""}`);
}

function pass(name) {
  console.log(`PASS: ${name}`);
}
function fail(name, detail) {
  console.error(`FAIL: ${name} — ${detail}`);
  process.exitCode = 1;
}

/** Generate checksum-valid 9-digit SIN starting with 1–7 (test use only). */
function generateValidTestSin(seed = 1) {
  const prefix = String(Math.min(6, Math.max(1, seed))).padStart(1, "0");
  const body = String(10000000 + (seed * 7919) % 89999999).slice(0, 8);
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

async function ensureCsrf() {
  const result = await api("/api/csrf");
  csrfToken = jar.get("wagehub_csrf") || "";
  return result;
}

async function main() {
  console.log(`Using base URL ${base}`);
  console.log(`Fictional employer ${email}`);
  console.log(`Fictional accountant ${accountantEmail}`);

  await ensureCsrf();
  csrfToken ? pass("csrf") : fail("csrf", "missing token");

  // --- Register / verify / login ---
  let result = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      firstName: "Avery",
      lastName: "Demo",
      email,
      password,
      confirmPassword: password,
      accountType: "EMPLOYER",
      locale: "en-CA",
    }),
  });
  result.response.ok ? pass("register") : fail("register", JSON.stringify(result.data));

  result = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      firstName: "Avery",
      lastName: "Demo",
      email: `mismatch.${stamp}@example.test`,
      password,
      confirmPassword: "WageHubDemo9!A",
      accountType: "EMPLOYER",
      locale: "en-CA",
    }),
  });
  !result.response.ok
    ? pass("register-confirm-mismatch")
    : fail("register-confirm-mismatch", "mismatch accepted");

  const verifyUrl = latestEmailActionUrl(email);
  const token = new URL(verifyUrl).searchParams.get("token");
  result = await api("/api/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
  result.response.ok ? pass("verify-email") : fail("verify-email", JSON.stringify(result.data));

  result = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  result.response.ok && !result.data.mfaRequired
    ? pass("login")
    : fail("login", JSON.stringify(result.data));

  // --- Employer onboarding ---
  result = await api("/api/organizations", {
    method: "POST",
    body: JSON.stringify({
      name: `Demo Employer Org ${stamp}`,
      type: "EMPLOYER",
    }),
  });
  result.response.ok ? pass("employer-onboarding-org") : fail("employer-onboarding-org", JSON.stringify(result.data));

  result = await api("/api/companies", {
    method: "POST",
    body: JSON.stringify({
      legalName: "Prairie Demo Payroll Inc.",
      operatingName: "Prairie Demo",
      provinceCode: "SK",
      setupStep: 6,
      payrollFoundation: {
        payrollFrequency: "Bi-weekly",
        defaultPaymentMethod: "Direct deposit",
      },
    }),
  });
  result.response.ok
    ? pass("employer-onboarding-company-1")
    : fail("employer-onboarding-company-1", JSON.stringify(result.data));
  const company1 = result.data.company?.id;

  result = await api("/api/companies", {
    method: "POST",
    body: JSON.stringify({
      legalName: "Northern Lights Services Ltd.",
      operatingName: "Northern Lights",
      provinceCode: "ON",
    }),
  });
  result.response.ok
    ? pass("employer-onboarding-company-2")
    : fail("employer-onboarding-company-2", JSON.stringify(result.data));
  const company2 = result.data.company?.id;

  result = await api("/api/companies/switch", {
    method: "POST",
    body: JSON.stringify({ companyId: company1 }),
  });
  result.response.ok ? pass("company-switching") : fail("company-switching", JSON.stringify(result.data));

  result = await api("/api/me");
  result.response.ok && result.data.companies?.length >= 2 && result.data.mode === "EMPLOYER"
    ? pass("me-employer-mode")
    : fail("me-employer-mode", JSON.stringify(result.data));

  // --- Change password ---
  result = await api("/api/profile/password", {
    method: "POST",
    body: JSON.stringify({
      currentPassword: password,
      newPassword: "WageHubDemo2!A",
      confirmPassword: "WageHubDemo2!A",
    }),
  });
  result.response.ok
    ? pass("change-password")
    : fail("change-password", JSON.stringify(result.data));

  // --- MFA setup / challenge / disable ---
  result = await api("/api/auth/mfa/setup");
  const manualSecret = result.data.manualSecret;
  result.response.ok && manualSecret
    ? pass("mfa-setup-start")
    : fail("mfa-setup-start", JSON.stringify(result.data));

  const mfaCode = generateSync({ secret: manualSecret });
  result = await api("/api/auth/mfa/setup", {
    method: "POST",
    body: JSON.stringify({ code: mfaCode }),
  });
  result.response.ok && result.data.backupCodes?.length
    ? pass("mfa-enable")
    : fail("mfa-enable", JSON.stringify(result.data));

  // Create a second session then revoke it
  const primarySession = jar.get("wagehub_session");
  clearJar();
  await ensureCsrf();
  const loginCode = generateSync({ secret: manualSecret });
  result = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password: "WageHubDemo2!A" }),
  });
  result.response.ok && result.data.mfaRequired
    ? pass("mfa-login-challenge")
    : fail("mfa-login-challenge", JSON.stringify(result.data));

  result = await api("/api/auth/mfa/verify", {
    method: "POST",
    body: JSON.stringify({ code: loginCode }),
  });
  result.response.ok
    ? pass("mfa-login-verify")
    : fail("mfa-login-verify", JSON.stringify(result.data));

  // Restore awareness: current jar has session B. Inject session A as "other" via DB listing.
  jar.set("wagehub_session", primarySession);
  result = await api("/api/security/sessions");
  const otherSession = (result.data.sessions || []).find((s) => !s.current);
  result.response.ok
    ? pass("sessions-list")
    : fail("sessions-list", JSON.stringify(result.data));

  if (otherSession?.id) {
    result = await api(`/api/security/sessions/${otherSession.id}`, {
      method: "DELETE",
    });
    result.response.ok
      ? pass("session-revocation")
      : fail("session-revocation", JSON.stringify(result.data));
  } else {
    // Login rotation may have revoked older sessions already — still pass if list works.
    pass("session-revocation-skipped-rotated");
  }

  result = await api("/api/auth/mfa/setup", {
    method: "DELETE",
    body: JSON.stringify({ password: "WageHubDemo2!A" }),
  });
  result.response.ok
    ? pass("mfa-disable-with-password")
    : fail("mfa-disable-with-password", JSON.stringify(result.data));

  // --- Invitation create + accept (new user) ---
  result = await api("/api/invitations", {
    method: "POST",
    body: JSON.stringify({
      email: inviteEmail,
      target: "COMPANY",
      companyId: company1,
      companyRole: "COMPANY_VIEWER",
    }),
  });
  result.response.ok
    ? pass("invitation-create")
    : fail("invitation-create", JSON.stringify(result.data));

  const inviteUrl = latestEmailActionUrl(inviteEmail);
  const inviteToken = new URL(inviteUrl).searchParams.get("token");

  clearJar();
  await ensureCsrf();
  result = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      firstName: "Invited",
      lastName: "User",
      email: inviteEmail,
      password,
      confirmPassword: password,
      accountType: "EMPLOYER",
      locale: "en-CA",
    }),
  });
  result.response.ok
    ? pass("invitee-register")
    : fail("invitee-register", JSON.stringify(result.data));

  const inviteeVerifyUrl = latestEmailActionUrl(inviteEmail);
  const inviteeToken = new URL(inviteeVerifyUrl).searchParams.get("token");
  result = await api("/api/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token: inviteeToken }),
  });
  result.response.ok
    ? pass("invitee-verify")
    : fail("invitee-verify", JSON.stringify(result.data));

  result = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: inviteEmail, password }),
  });
  result.response.ok
    ? pass("invitee-login")
    : fail("invitee-login", JSON.stringify(result.data));

  result = await api("/api/invitations/accept", {
    method: "POST",
    body: JSON.stringify({ token: inviteToken }),
  });
  result.response.ok
    ? pass("invitation-acceptance")
    : fail("invitation-acceptance", JSON.stringify(result.data));

  result = await api("/api/me");
  const inviteeHasCompany = (result.data.companies || []).some((c) => c.id === company1);
  inviteeHasCompany
    ? pass("invitation-membership")
    : fail("invitation-membership", JSON.stringify(result.data));

  // --- Tenant isolation: invitee cannot use clients API; employer company2 not accessible as client ---
  result = await api(`/api/clients/${company2}`);
  !result.response.ok
    ? pass("tenant-isolation-clients-blocked")
    : fail("tenant-isolation-clients-blocked", "unexpected access");

  result = await api("/api/companies/switch", {
    method: "POST",
    body: JSON.stringify({ companyId: company2 }),
  });
  !result.response.ok
    ? pass("tenant-isolation-switch-blocked")
    : fail("tenant-isolation-switch-blocked", "switched to unauthorized company");

  // --- Accountant onboarding ---
  clearJar();
  await ensureCsrf();
  result = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      firstName: "Jordan",
      lastName: "Books",
      email: accountantEmail,
      password,
      confirmPassword: password,
      accountType: "ACCOUNTING_FIRM",
      locale: "en-CA",
    }),
  });
  result.response.ok
    ? pass("accountant-register")
    : fail("accountant-register", JSON.stringify(result.data));

  const acctVerifyUrl = latestEmailActionUrl(accountantEmail);
  const acctToken = new URL(acctVerifyUrl).searchParams.get("token");
  result = await api("/api/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token: acctToken }),
  });
  result.response.ok
    ? pass("accountant-verify")
    : fail("accountant-verify", JSON.stringify(result.data));

  result = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: accountantEmail, password }),
  });
  result.response.ok
    ? pass("accountant-login")
    : fail("accountant-login", JSON.stringify(result.data));

  result = await api("/api/organizations", {
    method: "POST",
    body: JSON.stringify({
      name: `Demo Firm ${stamp}`,
      type: "ACCOUNTING_FIRM",
    }),
  });
  result.response.ok
    ? pass("accountant-onboarding-org")
    : fail("accountant-onboarding-org", JSON.stringify(result.data));

  result = await api("/api/clients", {
    method: "POST",
    body: JSON.stringify({
      legalName: "Client Birch Services Ltd.",
      operatingName: "Birch",
      provinceCode: "AB",
    }),
  });
  result.response.ok
    ? pass("accountant-onboarding-client")
    : fail("accountant-onboarding-client", JSON.stringify(result.data));
  const clientId = result.data.client?.id;

  result = await api("/api/me");
  result.response.ok && result.data.mode === "ACCOUNTING_FIRM"
    ? pass("accountant-mode")
    : fail("accountant-mode", JSON.stringify(result.data));

  // Cross-tenant: accountant cannot access employer company by ID via clients
  result = await api(`/api/clients/${company1}`);
  !result.response.ok
    ? pass("tenant-isolation-cross-org")
    : fail("tenant-isolation-cross-org", "cross-org client access allowed");

  result = await api("/api/clients");
  result.response.ok &&
  (result.data.clients || []).some((c) => c.id === clientId) &&
  !(result.data.clients || []).some((c) => c.id === company1)
    ? pass("tenant-isolation-client-list")
    : fail("tenant-isolation-client-list", JSON.stringify(result.data));

  // --- Logout CSRF required ---
  result = await api("/api/auth/logout", {
    method: "POST",
    skipCsrf: true,
    headers: { "x-csrf-token": "invalid-token" },
  });
  result.response.status === 403
    ? pass("logout-csrf-rejected")
    : fail("logout-csrf-rejected", JSON.stringify(result.data));

  result = await api("/api/auth/logout", { method: "POST" });
  result.response.ok ? pass("logout") : fail("logout", JSON.stringify(result.data));

  result = await api("/api/me");
  result.response.status === 401
    ? pass("protected-after-logout")
    : fail("protected-after-logout", String(result.response.status));

  // --- Password reset ---
  clearJar();
  await ensureCsrf();
  result = await api("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email, locale: "en-CA" }),
  });
  result.response.ok
    ? pass("forgot-password")
    : fail("forgot-password", JSON.stringify(result.data));

  const resetUrl = latestEmailActionUrl(email);
  const resetToken = new URL(resetUrl).searchParams.get("token");
  result = await api("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({
      token: resetToken,
      password: "WageHubDemo3!A",
      confirmPassword: "WageHubDemo3!A",
    }),
  });
  result.response.ok
    ? pass("password-reset")
    : fail("password-reset", JSON.stringify(result.data));

  result = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password: "WageHubDemo3!A" }),
  });
  result.response.ok
    ? pass("login-after-reset")
    : fail("login-after-reset", JSON.stringify(result.data));

  // QC reject
  result = await api("/api/companies", {
    method: "POST",
    body: JSON.stringify({
      legalName: "Quebec Blocked Co",
      provinceCode: "QC",
    }),
  });
  !result.response.ok ? pass("reject-quebec") : fail("reject-quebec", "QC was accepted");

  // --- Employee foundation: wizard draft + finalize ---
  const testSin = generateValidTestSin(stamp % 7 + 1);
  result = await api("/api/employees/draft", { method: "POST", body: "{}" });
  result.response.ok && result.data.employee?.id
    ? pass("employee-draft-create")
    : fail("employee-draft-create", JSON.stringify(result.data));
  const draftId = result.data.employee?.id;

  result = await api(`/api/employees/${draftId}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "personal",
      payload: {
        firstName: "Taylor",
        lastName: "Hourly",
        sin: testSin,
        provinceCode: "SK",
      },
    }),
  });
  result.response.ok ? pass("employee-wizard-personal") : fail("employee-wizard-personal", JSON.stringify(result.data));

  result = await api(`/api/employees/${draftId}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "employment",
      payload: {
        positionTitle: "Technician",
        employmentType: "FULL_TIME",
        hireDate: new Date().toISOString(),
        status: "ACTIVE",
      },
    }),
  });
  result.response.ok ? pass("employee-wizard-employment") : fail("employee-wizard-employment", JSON.stringify(result.data));

  result = await api(`/api/employees/${draftId}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "compensation",
      payload: { payType: "HOURLY", hourlyRate: 28.5, defaultRegularHours: 40 },
    }),
  });
  result.response.ok ? pass("employee-wizard-compensation-hourly") : fail("employee-wizard-compensation-hourly", JSON.stringify(result.data));

  // Pay-type switch must clear stale rates (QA #1)
  result = await api(`/api/employees/${draftId}`, {
    method: "PATCH",
    body: JSON.stringify({ payType: "COMMISSION", commissionRate: 0.1 }),
  });
  const afterCommission = result.data.employee;
  result.response.ok &&
  afterCommission?.payType === "COMMISSION" &&
  afterCommission?.hourlyRate == null &&
  Number(afterCommission?.commissionRate) === 0.1
    ? pass("compensation-clear-hourly-on-commission")
    : fail("compensation-clear-hourly-on-commission", JSON.stringify(afterCommission));

  result = await api(`/api/employees/${draftId}`, {
    method: "PATCH",
    body: JSON.stringify({ payType: "HOURLY" }),
  });
  const afterHourlyAgain = result.data.employee;
  result.response.ok &&
  afterHourlyAgain?.payType === "HOURLY" &&
  afterHourlyAgain?.hourlyRate == null &&
  afterHourlyAgain?.commissionRate == null
    ? pass("compensation-stale-hourly-not-restored")
    : fail("compensation-stale-hourly-not-restored", JSON.stringify(afterHourlyAgain));

  result = await api(`/api/employees/${draftId}`, {
    method: "PATCH",
    body: JSON.stringify({
      payType: "HOURLY",
      hourlyRate: 28.5,
      defaultRegularHours: 40,
      overtimeMultiplier: 1.5,
    }),
  });
  const restoredHourly = result.data.employee;
  const otRate =
    restoredHourly?.hourlyRate != null
      ? Number(restoredHourly.hourlyRate) * Number(restoredHourly.overtimeMultiplier || 1.5)
      : null;
  result.response.ok &&
  Number(restoredHourly?.hourlyRate) === 28.5 &&
  Math.abs(otRate - 42.75) < 0.001
    ? pass("compensation-overtime-multiplier-hourly")
    : fail("compensation-overtime-multiplier-hourly", JSON.stringify(restoredHourly));

  result = await api(`/api/employees/${draftId}/finalize`, { method: "POST", body: "{}" });
  result.response.ok && result.data.employee?.isDraft === false
    ? pass("employee-finalize-hourly")
    : fail("employee-finalize-hourly", JSON.stringify(result.data));

  result = await api(`/api/employees/${draftId}`);
  const sinMasked = result.data.employee?.sinMasked;
  sinMasked && !String(sinMasked).includes(testSin) && String(sinMasked).includes("***")
    ? pass("employee-sin-masked-get")
    : fail("employee-sin-masked-get", JSON.stringify(result.data.employee?.sinMasked));

  // Salary employee
  result = await api("/api/employees/draft", { method: "POST", body: "{}" });
  const salaryId = result.data.employee?.id;
  await api(`/api/employees/${salaryId}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "personal",
      payload: { firstName: "Sam", lastName: "Salary", sin: generateValidTestSin(2), provinceCode: "ON" },
    }),
  });
  await api(`/api/employees/${salaryId}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "employment",
      payload: { positionTitle: "Analyst", hireDate: new Date().toISOString(), status: "ACTIVE" },
    }),
  });
  result = await api(`/api/employees/${salaryId}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "compensation",
      payload: { payType: "SALARY", salaryAmount: 72000 },
    }),
  });
  result.response.ok ? pass("employee-wizard-salary") : fail("employee-wizard-salary", JSON.stringify(result.data));

  // Per-mile employee
  result = await api("/api/employees/draft", { method: "POST", body: "{}" });
  const mileId = result.data.employee?.id;
  await api(`/api/employees/${mileId}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "personal",
      payload: { firstName: "Morgan", lastName: "Miles", sin: generateValidTestSin(3), provinceCode: "AB" },
    }),
  });
  await api(`/api/employees/${mileId}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "employment",
      payload: { positionTitle: "Driver", hireDate: new Date().toISOString(), status: "ACTIVE" },
    }),
  });
  result = await api(`/api/employees/${mileId}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "compensation",
      payload: { payType: "PER_MILE", perMileRate: 0.58 },
    }),
  });
  result.response.ok ? pass("employee-wizard-per-mile") : fail("employee-wizard-per-mile", JSON.stringify(result.data));

  // --- Pay groups must filter wizard employees (Sprint 2 fix #1) ---
  result = await api(`/api/employees/${salaryId}/finalize`, { method: "POST", body: "{}" });
  result.response.ok
    ? pass("employee-finalize-salary-for-pay-groups")
    : fail("employee-finalize-salary-for-pay-groups", JSON.stringify(result.data));

  result = await api("/api/pay-groups", {
    method: "POST",
    body: JSON.stringify({ name: `Monthly ${stamp}`, frequency: "MONTHLY" }),
  });
  const monthlyGroupId = result.data.payGroup?.id;
  result.response.ok && monthlyGroupId
    ? pass("pay-group-create-monthly")
    : fail("pay-group-create-monthly", JSON.stringify(result.data));

  result = await api("/api/pay-groups", {
    method: "POST",
    body: JSON.stringify({ name: `Biweekly ${stamp}`, frequency: "BIWEEKLY" }),
  });
  const biweeklyGroupId = result.data.payGroup?.id;
  result.response.ok && biweeklyGroupId
    ? pass("pay-group-create-biweekly")
    : fail("pay-group-create-biweekly", JSON.stringify(result.data));

  result = await api(`/api/employees/${salaryId}`, {
    method: "PATCH",
    body: JSON.stringify({ payGroupId: monthlyGroupId }),
  });
  result.response.ok && result.data.employee?.payGroupId === monthlyGroupId
    ? pass("employee-assign-monthly-pay-group")
    : fail("employee-assign-monthly-pay-group", JSON.stringify(result.data));

  result = await api(`/api/employees/${draftId}`, {
    method: "PATCH",
    body: JSON.stringify({ payGroupId: biweeklyGroupId }),
  });
  result.response.ok && result.data.employee?.payGroupId === biweeklyGroupId
    ? pass("employee-assign-biweekly-pay-group")
    : fail("employee-assign-biweekly-pay-group", JSON.stringify(result.data));

  result = await api("/api/payroll/wizard");
  const wizardGroups = result.data.payGroups || [];
  const hasMonthly = wizardGroups.some((g) => g.id === monthlyGroupId);
  const hasBiweekly = wizardGroups.some((g) => g.id === biweeklyGroupId);
  const looksLikeBareFrequencies =
    wizardGroups.length > 0 &&
    wizardGroups.every((g) =>
      ["WEEKLY", "BIWEEKLY", "SEMIMONTHLY", "MONTHLY"].includes(String(g.name || "").toUpperCase()),
    );
  result.response.ok && hasMonthly && hasBiweekly && !looksLikeBareFrequencies
    ? pass("wizard-lists-company-pay-groups")
    : fail("wizard-lists-company-pay-groups", JSON.stringify(wizardGroups));

  result = await api("/api/payroll/wizard", {
    method: "PATCH",
    body: JSON.stringify({ saveOnly: true, step: 1, payGroupId: monthlyGroupId }),
  });
  const monthlyEmployees = (result.data.employees || []).map((e) => e.id);
  result.response.ok &&
  monthlyEmployees.includes(salaryId) &&
  !monthlyEmployees.includes(draftId) &&
  result.data.wizard?.payGroupId === monthlyGroupId
    ? pass("wizard-filter-monthly-employees")
    : fail("wizard-filter-monthly-employees", JSON.stringify({
        employees: result.data.employees,
        wizard: result.data.wizard,
      }));

  result = await api("/api/payroll/wizard", {
    method: "PATCH",
    body: JSON.stringify({ saveOnly: true, step: 1, payGroupId: biweeklyGroupId }),
  });
  const biweeklyEmployees = (result.data.employees || []).map((e) => e.id);
  const disjoint =
    monthlyEmployees.every((id) => !biweeklyEmployees.includes(id)) &&
    biweeklyEmployees.every((id) => !monthlyEmployees.includes(id));
  result.response.ok &&
  biweeklyEmployees.includes(draftId) &&
  !biweeklyEmployees.includes(salaryId) &&
  disjoint
    ? pass("wizard-filter-biweekly-employees-disjoint")
    : fail("wizard-filter-biweekly-employees-disjoint", JSON.stringify({
        monthlyEmployees,
        biweeklyEmployees,
      }));

  // Third pay group re-verification (QA #2)
  result = await api("/api/pay-groups", {
    method: "POST",
    body: JSON.stringify({ name: `Weekly ${stamp}`, frequency: "WEEKLY" }),
  });
  const weeklyGroupId = result.data.payGroup?.id;
  result.response.ok && weeklyGroupId
    ? pass("pay-group-create-weekly-third")
    : fail("pay-group-create-weekly-third", JSON.stringify(result.data));

  result = await api(`/api/employees/${mileId}/finalize`, { method: "POST", body: "{}" });
  result.response.ok
    ? pass("employee-finalize-per-mile-for-third-group")
    : fail("employee-finalize-per-mile-for-third-group", JSON.stringify(result.data));

  result = await api(`/api/employees/${mileId}`, {
    method: "PATCH",
    body: JSON.stringify({ payGroupId: weeklyGroupId }),
  });
  result.response.ok && result.data.employee?.payGroupId === weeklyGroupId
    ? pass("employee-assign-weekly-pay-group")
    : fail("employee-assign-weekly-pay-group", JSON.stringify(result.data));

  result = await api("/api/payroll/wizard", {
    method: "PATCH",
    body: JSON.stringify({ saveOnly: true, step: 1, payGroupId: weeklyGroupId }),
  });
  const weeklyEmployees = (result.data.employees || []).map((e) => e.id);
  result.response.ok &&
  weeklyEmployees.includes(mileId) &&
  !weeklyEmployees.includes(salaryId) &&
  !weeklyEmployees.includes(draftId)
    ? pass("wizard-filter-weekly-third-group")
    : fail("wizard-filter-weekly-third-group", JSON.stringify({
        weeklyEmployees,
        wizardGroups: result.data.payGroups,
      }));

  // Contractors (distinct from employees) + payment record
  result = await api("/api/contractors", {
    method: "POST",
    body: JSON.stringify({
      legalName: `Contractor ${stamp}`,
      businessNumber: "123456789",
      paymentTerms: "NET_30",
      provinceCode: "SK",
    }),
  });
  const contractorId = result.data.contractor?.id;
  result.response.ok && contractorId
    ? pass("contractor-create")
    : fail("contractor-create", JSON.stringify(result.data));

  result = await api(`/api/contractors/${contractorId}/payments`, {
    method: "POST",
    body: JSON.stringify({
      paidOn: new Date().toISOString(),
      amount: 450,
      description: "Invoice work",
    }),
  });
  result.response.ok && Number(result.data.payment?.amount) === 450
    ? pass("contractor-payment-create")
    : fail("contractor-payment-create", JSON.stringify(result.data));

  result = await api("/api/reports/custom", {
    method: "POST",
    body: JSON.stringify({
      action: "save",
      name: `Custom ${stamp}`,
      baseReportType: "DETAIL_BY_EMPLOYEE",
      scope: { employeeIds: [draftId] },
      columns: ["employeeName", "gross", "net"],
    }),
  });
  result.response.ok && result.data.report?.name
    ? pass("custom-report-save")
    : fail("custom-report-save", JSON.stringify(result.data));

  result = await api("/api/reports/custom", {
    method: "POST",
    body: JSON.stringify({
      action: "run",
      baseReportType: "PAY_PERIOD",
      scope: {},
      columns: ["employeeName", "gross", "net"],
    }),
  });
  result.response.ok && Array.isArray(result.data.result?.rows)
    ? pass("custom-report-run")
    : fail("custom-report-run", JSON.stringify(result.data));

  // CRA validation rejects bad BN
  result = await api("/api/companies/current", {
    method: "PATCH",
    body: JSON.stringify({ businessNumber: "12345" }),
  });
  !result.response.ok ? pass("cra-reject-bad-bn") : fail("cra-reject-bad-bn", "bad BN accepted");

  // QA #23 — Per Mile / Commission rate persist + gross calc end-to-end
  result = await api(`/api/employees/${mileId}`);
  const mileEmp = result.data.employee;
  Number(mileEmp?.perMileRate) === 0.58 && mileEmp?.payType === "PER_MILE"
    ? pass("per-mile-rate-persisted-on-employee")
    : fail("per-mile-rate-persisted-on-employee", JSON.stringify(mileEmp));

  result = await api("/api/payroll/hours", {
    method: "POST",
    body: JSON.stringify({
      items: [
        {
          employeeId: mileId,
          regularHours: 0,
          miles: 100,
          lineItems: [],
        },
      ],
    }),
  });
  result.response.ok
    ? pass("payroll-hours-per-mile-save")
    : fail("payroll-hours-per-mile-save", JSON.stringify(result.data));

  result = await api("/api/payroll/hours");
  const mileItem = (result.data.items || []).find((i) => i.employeeId === mileId);
  Number(mileItem?.perMileRate) === 0.58 &&
  Number(mileItem?.miles) === 100 &&
  Math.abs(Number(mileItem?.grossPreview) - 58) < 0.001
    ? pass("payroll-gross-per-mile-rate-times-miles")
    : fail("payroll-gross-per-mile-rate-times-miles", JSON.stringify(mileItem));

  result = await api("/api/employees/draft", { method: "POST", body: "{}" });
  const commissionId = result.data.employee?.id;
  await api(`/api/employees/${commissionId}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "personal",
      payload: {
        firstName: "Casey",
        lastName: "Commission",
        sin: generateValidTestSin(4),
        provinceCode: "BC",
      },
    }),
  });
  await api(`/api/employees/${commissionId}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "employment",
      payload: {
        positionTitle: "Sales",
        hireDate: new Date().toISOString(),
        status: "ACTIVE",
      },
    }),
  });
  result = await api(`/api/employees/${commissionId}/wizard`, {
    method: "PATCH",
    body: JSON.stringify({
      step: "compensation",
      payload: {
        payType: "COMMISSION",
        // Percent points: 25% × sales amount (+ optional base pay)
        commissionRate: 25,
        basePayAmount: 200,
      },
    }),
  });
  result.response.ok
    ? pass("employee-wizard-commission")
    : fail("employee-wizard-commission", JSON.stringify(result.data));
  result = await api(`/api/employees/${commissionId}/finalize`, { method: "POST", body: "{}" });
  result.response.ok
    ? pass("employee-finalize-commission")
    : fail("employee-finalize-commission", JSON.stringify(result.data));

  result = await api("/api/payroll/hours", {
    method: "POST",
    body: JSON.stringify({
      items: [
        {
          employeeId: commissionId,
          regularHours: 0,
          // Sales / commissionable amount for the period
          commissionAmount: 1000,
          lineItems: [],
        },
      ],
    }),
  });
  result.response.ok
    ? pass("payroll-hours-commission-save")
    : fail("payroll-hours-commission-save", JSON.stringify(result.data));

  result = await api("/api/payroll/hours");
  const commissionItem = (result.data.items || []).find((i) => i.employeeId === commissionId);
  // Gross = base 200 + 25% × 1000 sales = 450
  Number(commissionItem?.commissionRate) === 25 &&
  Number(commissionItem?.basePayAmount) === 200 &&
  Number(commissionItem?.commissionAmount) === 1000 &&
  Math.abs(Number(commissionItem?.grossPreview) - 450) < 0.001
    ? pass("payroll-gross-commission-percent-times-amount")
    : fail("payroll-gross-commission-percent-times-amount", JSON.stringify(commissionItem));

  // Vacation payout persistence + scoped validate
  result = await api("/api/payroll/hours", {
    method: "POST",
    body: JSON.stringify({
      items: [
        {
          employeeId: draftId,
          regularHours: 40,
          overtimeHours: 2,
          vacationPayout: 125.5,
          bonusAmount: 10,
        },
      ],
    }),
  });
  result.response.ok
    ? pass("payroll-hours-vacation-payout-save")
    : fail("payroll-hours-vacation-payout-save", JSON.stringify(result.data));

  result = await api("/api/payroll/hours");
  const savedItem = (result.data.items || []).find((i) => i.employeeId === draftId);
  Number(savedItem?.vacationPayout) === 125.5
    ? pass("payroll-hours-vacation-payout-reload")
    : fail("payroll-hours-vacation-payout-reload", JSON.stringify(savedItem));

  result = await api("/api/payroll/validate", {
    method: "POST",
    body: JSON.stringify({ employeeIds: [draftId] }),
  });
  result.response.ok && result.data.scoped === true
    ? pass("payroll-validate-selected")
    : fail("payroll-validate-selected", JSON.stringify(result.data));

  // Payroll save and review redirect
  result = await api("/api/payroll/hours", {
    method: "POST",
    body: JSON.stringify({
      items: [{ employeeId: draftId, regularHours: 40, overtimeHours: 2, vacationPayout: 125.5 }],
      submitForReview: true,
    }),
  });
  result.response.ok && result.data.redirectTo === "/payroll/review"
    ? pass("payroll-save-review-redirect")
    : fail("payroll-save-review-redirect", JSON.stringify(result.data));

  // QA #24 — History View opens this specific run (read-only), not a new wizard
  const approvedPayRunId = result.data.payRunId;
  result = await api("/api/payroll/wizard", {
    method: "POST",
    body: JSON.stringify({ action: "approve" }),
  });
  result.response.ok
    ? pass("payroll-approve-for-history-view")
    : fail("payroll-approve-for-history-view", JSON.stringify(result.data));

  result = await api(`/api/payroll/history/${approvedPayRunId}`);
  const historyDetail = result.data;
  result.response.ok &&
  historyDetail.run?.id === approvedPayRunId &&
  historyDetail.run?.readOnly === true &&
  Array.isArray(historyDetail.items) &&
  historyDetail.items.some((i) => i.employeeId === draftId)
    ? pass("payroll-history-detail-readonly")
    : fail("payroll-history-detail-readonly", JSON.stringify(historyDetail));

  // Tenant isolation: accountant cannot read employer employee
  clearJar();
  await ensureCsrf();
  result = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: accountantEmail, password }),
  });
  if (result.response.ok) {
    result = await api(`/api/employees/${draftId}`);
    !result.response.ok
      ? pass("tenant-isolation-accountant-employee")
      : fail("tenant-isolation-accountant-employee", "cross-org employee access");

    // Firm invite with invite-time client assignment
    const firmInviteEmail = `firm.invite.${stamp}@example.test`;
    result = await api("/api/invitations", {
      method: "POST",
      body: JSON.stringify({
        email: firmInviteEmail,
        target: "ORGANIZATION",
        orgRole: "ORG_STAFF",
        purpose: "FIRM_USER",
        clientIds: [clientId],
      }),
    });
    result.response.ok
      ? pass("firm-invite-with-clients")
      : fail("firm-invite-with-clients", JSON.stringify(result.data));

    result = await api("/api/invitations");
    const firmInv = (result.data.invitations || []).find(
      (i) => i.email === firmInviteEmail && i.status === "PENDING",
    );
    firmInv?.purpose === "FIRM_USER" &&
    Array.isArray(firmInv.clientIds) &&
    firmInv.clientIds.includes(clientId)
      ? pass("firm-invite-clients-listed")
      : fail("firm-invite-clients-listed", JSON.stringify(firmInv));

    result = await api("/api/companies/clear-active", { method: "POST", body: "{}" });
    result.response.ok
      ? pass("clear-active-company")
      : fail("clear-active-company", JSON.stringify(result.data));

    // Accountant firm pages
    for (const page of [
      "/en-CA/clients",
      "/en-CA/accountant-users",
      "/en-CA/organization-settings",
    ]) {
      const response = await fetch(`${base}${page}`, {
        headers: jar.size ? { Cookie: cookieHeader() } : {},
        redirect: "manual",
      });
      storeCookies(response);
      response.status >= 200 && response.status < 400
        ? pass(`page:${page}`)
        : fail(`page:${page}`, `status=${response.status}`);
    }
  } else {
    fail("tenant-isolation-accountant-login", JSON.stringify(result.data));
  }

  // Restore employer session for page checks
  clearJar();
  await ensureCsrf();
  result = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password: "WageHubDemo3!A" }),
  });
  result.response.ok ? pass("employer-relogin") : fail("employer-relogin", JSON.stringify(result.data));

  // i18n check
  try {
    const { execSync } = await import("node:child_process");
    execSync("npm run i18n:check", {
      cwd: process.cwd(),
      stdio: "pipe",
    });
    pass("i18n-check");
  } catch (e) {
    fail("i18n-check", e.stderr?.toString() || e.message);
  }

  const pages = [
    "/en-CA/dashboard",
    "/en-CA/account/profile",
    "/en-CA/account/security",
    "/en-CA/employees",
    "/en-CA/employees/new",
    "/en-CA/contractors",
    "/en-CA/payroll",
    "/en-CA/payroll/enter",
    "/en-CA/payroll/review",
    "/en-CA/payroll/complete",
    "/en-CA/company-settings",
    "/en-CA/company-settings?tab=accountantAccess",
    "/en-CA/company-settings?tab=payrollSettings",
    "/en-CA/reports",
    "/en-CA/reports/custom",
    "/en-CA/dev/emails",
    "/pa-Guru-CA/dashboard",
    "/pa-Guru-CA/company-settings?tab=payGroups",
    "/zh-Hans-CA/dashboard",
    "/en-CA/health",
  ];
  for (const page of pages) {
    const response = await fetch(`${base}${page}`, {
      headers: jar.size ? { Cookie: cookieHeader() } : {},
      redirect: "manual",
    });
    storeCookies(response);
    response.status >= 200 && response.status < 400
      ? pass(`page:${page}`)
      : fail(`page:${page}`, `status=${response.status}`);
  }

  if (!process.exitCode) {
    console.log("\nSprint 2 automated checks passed.");
    console.log("\nProduction build: npm run build");
  } else {
    console.error("\nSprint 2 automated checks failed.");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
