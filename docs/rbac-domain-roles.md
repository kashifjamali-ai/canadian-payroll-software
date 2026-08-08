# RBAC domain roles (DB ↔ product)

PostgreSQL / Prisma enums are **not** renamed in foundation. Product vocabulary maps at the domain layer.

## Organization (DB `OrgRole`)

| DB value | Domain (employer) | Domain (accounting firm) |
|---|---|---|
| `ORG_ADMIN` | `ORGANIZATION_ADMIN` (or `ORGANIZATION_OWNER` if org creator) | `ORGANIZATION_ADMIN` / `ACCOUNTANT` |
| `ORG_STAFF` / `ORG_MEMBER` | staff | `ACCOUNTANT_STAFF` |
| `ORG_READ_ONLY` | `ORG_READ_ONLY` | `ORG_READ_ONLY` |

## Company (DB `CompanyRole`) — four roles

Sprint 2 Foundation Guide names three product roles (Administrator, Approve payroll, View only). WageHub **keeps** a fourth **Payroll Preparer** so enter-payroll and approve-payroll can be split.

| Product label (UI) | DB `CompanyRole` | Domain | Aligns to guide |
|---|---|---|---|
| Administrator / Company Administrator | `COMPANY_ADMIN` | `COMPANY_ADMIN` | Administrator |
| Payroll Preparer | `PAYROLL_PREPARER` | `PAYROLL_PREPARER` | *(extension)* |
| Payroll Approver / Approve payroll | `EMPLOYER_APPROVER` | `PAYROLL_APPROVER` | Approve payroll |
| View Only | `COMPANY_VIEWER` | `VIEW_ONLY` | View only |

`EMPLOYEE_SELF_SERVICE` is Stage G (ESS) and is not a company-membership role in the employer UI.

### Permission matrix (company)

| Capability | Admin | Preparer | Approve payroll | View only |
|---|---|---|---|---|
| Run and submit a pay run | Yes | Yes | Yes | No |
| Approve a submitted pay run | Yes | No | Yes | No |
| Request changes on a submitted run | Yes | No | Yes | No |
| Add, edit, or remove employees | Yes | Yes | No | No |
| Edit item library (incl. CPP/EI toggles) | Yes | No | No | No |
| Edit pay groups, CPP/EI company settings, remitter, auto run | Yes | No | No | No |
| Add or remove users / invite accountant | Yes | No | No | No |
| View reports and pay history | Yes | Yes | Yes | Yes |
| Export reports | Out of Scope (Sprint 2) | — | — | — |

Source of truth: `apps/web/src/lib/rbac/permissions.ts` (`COMPANY_ADMIN`, `PAYROLL_PREPARER`, `PAYROLL_APPROVER`←`EMPLOYER_APPROVER`, `COMPANY_VIEWER`).

## Capability rules (server-enforced)

| Capability | Who |
|---|---|
| Enter / edit draft payroll | `payroll.enter` — preparer, approver, company admin, org admin/staff |
| Review / approve | `payroll.approve` — approver, company admin, org admin/staff |
| Same person may hold both roles | Allowed for MVP; checks remain capability-based |
| Accountant client access | Company membership on that client only |
| Employer company access | Company membership only |
| ESS | Own employee record only (Stage G) |

Support impersonation is **not** implemented; see `docs/support-access-architecture.md`.

## Tenancy notes (Sprint 2)

- Isolation is **application-level**: resolve `activeCompanyId` from session, verify `CompanyMembership`, then authorize with permissions. Client-supplied company IDs are never trusted alone.
- **Postgres RLS** is a future hardening item (guide: “consider”), not required to close Sprint 2.
- **MFA**: optional 2FA is implemented. Guide recommends default-on for firm admins; enforcement is a documented follow-up, not a Sprint 2 hard requirement.

## Sprint 2 correction / foundation

**Accountant Users** (firm invitations, optional invite-time client assignment, and post-accept assignment matrix) is included under `/accountant-users` and `PATCH /api/organization/members`.

**Pay Groups** CRUD and employee assignment are included for Sprint 2 foundation (`/api/pay-groups`, Company Settings → Pay groups).

Still out of scope for later sprints: Billing, Adjustments, Paystub memos, ROE engine, Year End, **statutory calculations**, CRA/T4 filing, direct deposit, auto-run execution, report exports.
