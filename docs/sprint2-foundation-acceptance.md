# Sprint 2 Foundation Guide — acceptance package

**Branch:** `sprint-2`  
**Guide:** WageHub Sprint 2 — Foundation (Employer & Accountant portals)  
**Status vocabulary:** Complete · Partial · Not Implemented · Out of Scope  

Do **not** treat this document as “everything Done.” Partial items list exact remaining work below.

---

## 1. Revised acceptance matrix

### Architecture & tenancy

| Requirement | Status |
|---|---|
| Organization + Company model; accounting firm org type | Complete |
| Membership links User ↔ Org/Company with role | Complete |
| Active company resolved server-side from membership | Complete |
| Accountant client switcher (no separate login) | Complete |
| Every company-scoped API checks membership + permission | Complete |
| Postgres RLS as second enforcement layer | Out of Scope *(documented follow-up hardening)* |

### Roles & RBAC

| Requirement | Status |
|---|---|
| Guide roles Administrator / Approve payroll / View only | Complete *(mapped; see §3)* |
| Additional Payroll Preparer role (product extension) | Complete *(kept; mapped in §3)* |
| Server-side reusable permission checks | Complete |
| Approve payroll can run + submit + approve (guide matrix) | Complete |

### Employer portal

| Requirement | Status |
|---|---|
| Home: primary Run payroll + status tiles | Complete |
| Home: autopilot toggle (schedule only) | Complete |
| Home: advanced settings tucked away | Complete |
| Add employee wizard (personal, employment & pay, items, review coverage) | Partial |
| Run payroll 5-step wizard | Complete |
| Review: flagged employees fix/exclude | Complete |
| Remittance amount + due date before confirm | Complete |
| Company settings: profile, CPP/EI, remitter, item library, users | Complete |
| Item library with per-item CPP/EI toggles | Complete |
| Pay groups CRUD; employee belongs to one group | Complete |
| Auto run: config UI + next-run preview only | Complete |
| Reports: payroll register + CRA remittance summary (read-only estimates) | Complete |
| Reports stubs (T4, YTD, vacation, exports) | Complete |
| Users & permissions: current access + invite | Complete |

### Accountant portal

| Requirement | Status |
|---|---|
| Client dashboard with role/status | Partial |
| Create new client on behalf of firm | Complete |
| Invite / connect **existing** independent employer org + employer approval before access | Partial |
| Client switcher | Complete |
| Approve payroll inside client file | Complete |
| Request changes + note | Complete |
| Same settings/reports scoped by client role | Complete |

### Security

| Requirement | Status |
|---|---|
| Password hashing (bcrypt), sessions, CSRF | Complete |
| Rate-limit login | Complete |
| Rate-limit invite-accept | Complete |
| Invite tokens hashed, single-use, expiry, email-bound | Complete |
| SIN encrypted at rest; masked UI; reveal audited | Complete |
| Audit: invite, role/settings, pay approve, CPP/EI catalog | Complete |
| Optional 2FA available | Complete |
| MFA **default-on** for accounting-firm administrators | Out of Scope *(guide: recommended, not required — follow-up)* |
| TLS / HSTS / secrets manager / backup restore process | Partial *(env-dependent; not fully productized in app docs)* |

### Explicitly out of Sprint 2 (guide)

| Item | Status |
|---|---|
| Auto run execution / background jobs | Out of Scope |
| Report exports | Out of Scope |
| Multi-province tax tables beyond one province | Out of Scope |
| T4 generation / filing | Out of Scope |
| Final statutory CPP/EI/tax engine | Out of Scope *(Sprint 3)* |

---

## 2. Every Partial item — exact remaining work

### P1 — Add employee wizard (guide “four-step” UX)
**Remaining:**
- Guide shows a linear **four-step** wizard (personal → employment & pay → income/deductions/benefits → review).
- Implementation covers those fields but uses a longer guided flow (personal, employment+pay group, compensation, tax, banking, vacation, documents, items, review).
- Collapse/regroup into the guide’s four visual steps **without** dropping Canadian TD1/banking requirements, or accept longer flow as product decision.

### P2 — Accountant client dashboard role/status display
**Remaining:**
- API returns role; directory UI should show **role + status per client** in the list (not only after entering a client / detail).

### P3 — Accountant → existing independent employer connection
**Remaining:**
- Separate cross-organization invitation where an accountant requests access to an **existing employer-owned Organization/Company**.
- Employer must **explicitly approve** before any membership is granted (never one-sided).
- Today: firm can **create** firm-owned clients and invite employer users; employer can invite accountants onto their company. The guide’s “connect existing business by email with client approval” path is **not** fully implemented as its own workflow.

### P4 — Transport / infra acceptance (TLS, secrets, backups)
**Remaining:**
- Document and verify production TLS/HSTS, secrets manager usage, and tested backup restore for the deployed environment.
- Not blocked for local/demo Sprint 2 functional acceptance, but not fully closed as ops checklist items in-app.

---

## 3. Four company roles → permissions (kept Preparer)

Guide names three roles; WageHub keeps a fourth **Payroll Preparer** for enter-without-approve.

| Product label | DB `CompanyRole` | Domain | Key permissions |
|---|---|---|---|
| Administrator | `COMPANY_ADMIN` | `COMPANY_ADMIN` | settings, users/invite, employees, payroll enter + approve, reports |
| Payroll Preparer | `PAYROLL_PREPARER` | `PAYROLL_PREPARER` | employees, payroll enter/edit period, view reports — **no** approve, **no** settings/users |
| Approve payroll | `EMPLOYER_APPROVER` | `PAYROLL_APPROVER` | payroll enter + approve, view employees/reports — **no** settings/users/manage employees |
| View only | `COMPANY_VIEWER` | `VIEW_ONLY` | company/employee/payroll **view** only |

Server enforcement: `apps/web/src/lib/rbac/permissions.ts` via `requirePermission` / `getApiTenant`.  
See also `docs/rbac-domain-roles.md`.

---

## 4. Item library (JSON catalog) — Sprint 2 acceptance note

`Company.payCodeCatalog` JSON is **accepted for Sprint 2** because it supports:
- Company-scoped storage (tenant isolation via active company membership)
- Income / deduction / benefit types
- Independent `cppApplicable` / `eiApplicable` toggles
- Validation on PATCH (`payCodeDefSchema`)
- Audit actions `pay_item.catalog_updated` / `pay_item.cpp_ei_updated`
- Selection on Add Employee (`Employee.selectedPayCodes`)

A normalized `PayItem` table may come later; not required to close Sprint 2 behaviour.

---

## 5. Reports — estimates / read-only (not statutory)

Payroll register and CRA remittance summary:
- Always `estimateOnly: true` + `readOnly: true` in API payloads
- UI badge **Read-only estimate** + warning banner
- Column labels use **(est.)**
- Copy states figures must not be filed; Sprint 3 engine produces CRA-final amounts

No Sprint 3 statutory engine was introduced. Reports reuse existing `mockStatutoryPreview` guidance helpers only.

---

## 6. MFA (guide wording)

Guide §7.1: *“Optional 2FA for Administrator role, **recommended** default-on for accounting firm accounts…”*

- **Interpretation:** recommendation, not a Sprint 2 hard requirement.
- **Status:** Optional MFA is implemented (`/account/security`, setup/verify APIs).
- **Follow-up (not Sprint 2 blocker):** enforce or default-enable MFA for firm `ORG_ADMIN` accounts.

---

## 7. Postgres RLS

- Application-level tenancy (membership + `activeCompanyId` + permission checks) is the Sprint 2 security boundary.
- Postgres RLS is a **future hardening** item under the guide’s “consider” language — Out of Scope for this acceptance close.

---

## 8. Pay Groups / Item Library / Reports — isolation & no Sprint 3 calc

Confirmed:
- Pay group APIs scope by `ctx.activeCompany.id` + `company.settings.manage` / `payroll.view`
- Reports APIs require `payroll.view` and load runs only for active company
- Item catalog PATCH requires `company.settings.manage`
- No CRA tax tables, T4 generation, or statutory engine modules added
- Remittance due dates are plain calendar approximations for UI guidance only (`lib/payroll/remittance-due.ts`)

---

## 9. Demo credentials & pages for manual review

| Portal | Email | Password |
|---|---|---|
| Employer | `avery.employer@example.test` | `WageHubDemo1!A` |
| Accountant | `jordan.accountant@example.test` | `WageHubDemo1!A` |

Base URL (local): `http://127.0.0.1:3000/en-CA`

### New / changed pages to review

| Page | Path |
|---|---|
| Home + autopilot | `/dashboard` |
| Run payroll wizard | `/payroll` |
| Company → Payroll settings (CPP/EI/remitter/auto run) | `/company-settings?tab=payrollSettings` |
| Company → Pay groups | `/company-settings?tab=payGroups` |
| Company → Item library | `/company-settings?tab=payrollConfig` |
| Company → Users & access | `/company-settings?tab=usersAccess` |
| Reports (register + remittance estimates) | `/reports` |
| Add employee (pay group + items step) | `/employees/new` |
| Accountant clients | `/clients` |
| Accountant users | `/accountant-users` |

### Final Acceptance — Mobile / responsive layout

| Gate | Status | Notes |
|---|---|---|
| **Mobile/responsive layout passes** | Partial | Approach: keep shared responsive polish on existing screens (no separate mobile-only flows this sprint). Smoke at ≤720px: employer dashboard, Run Payroll wizard, Add Employee wizard, employee profile tabs. Deeper tablet/phone redesign deferred. |

Smoke checklist (phone width):

1. Employer dashboard — status, stats, outstanding tasks, quick actions readable; no horizontal overflow.  
2. Run Payroll wizard — stepper wraps; primary actions reachable.  
3. Add Employee wizard — form fields stack to one column; progress markers usable.  
4. Employee profile tabs — tab bar scrollable/wraps; active panel only.  

### Short manual checklist

1. Employer login → Dashboard: Run payroll CTA, autopilot toggle, Advanced settings collapsed.  
2. Company → Pay groups: add a group; assign it on Add employee → Employment.  
3. Company → Payroll configuration: toggle CPP/EI on an income type; save; confirm audit/activity.  
4. Add employee → Income & deductions step: select catalog items.  
5. Run payroll: steps 1–5; on Review exclude a flagged employee; on Approve see remittance estimate + due date.  
6. As accountant in client workspace with REVIEW run: Request changes with note; employer sees banner and returns to enter pay.  
7. Reports: open register + remittance — badges say read-only estimate; no “final” wording.  
8. Users & access: current members listed; invite still works.  
9. Accountant: switch clients; confirm settings/reports stay scoped to active client.  
10. Confirm no path claims final CPP/EI/tax for CRA filing.  
11. Mobile/responsive Final Acceptance gate (above) at phone width.

---

## 10. Test matrix re-run (recorded)

| Check | Result |
|---|---|
| `npm run i18n:check` | PASS (1188 keys × 3 locales) |
| `npx tsc --noEmit` (apps/web) | PASS |
| `npm run test:sprint2` | PASS (auth, MFA optional, invitations, tenant isolation, payroll transitions, pages, i18n) |
| `npm run build` | PASS |
| Extra smoke: pay-group create/list, company members, report `estimateOnly`+`readOnly`, wizard remittance, accountant switch, cross-org switch blocked | PASS |

See also `docs/sprint2-test-matrix.md`.
