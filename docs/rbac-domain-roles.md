# RBAC domain roles (DB ↔ product)

PostgreSQL / Prisma enums are **not** renamed in foundation. Product vocabulary maps at the domain layer.

## Organization (DB `OrgRole`)

| DB value | Domain (employer) | Domain (accounting firm) |
|---|---|---|
| `ORG_ADMIN` | `ORGANIZATION_ADMIN` (or `ORGANIZATION_OWNER` if org creator) | `ORGANIZATION_ADMIN` / `ACCOUNTANT` |
| `ORG_STAFF` / `ORG_MEMBER` | staff | `ACCOUNTANT_STAFF` |
| `ORG_READ_ONLY` | `ORG_READ_ONLY` | `ORG_READ_ONLY` |

## Company (DB `CompanyRole`)

| DB value | Domain |
|---|---|
| `COMPANY_ADMIN` | `COMPANY_ADMIN` |
| `PAYROLL_PREPARER` | `PAYROLL_PREPARER` |
| `EMPLOYER_APPROVER` | `PAYROLL_APPROVER` |
| `COMPANY_VIEWER` | `VIEW_ONLY` |

`EMPLOYEE_SELF_SERVICE` is Stage G (ESS) and is not a company-membership role in the employer UI.

## Capability rules (server-enforced)

| Capability | Who |
|---|---|
| Enter / edit draft payroll | `payroll.enter` — preparer, company admin, org admin/staff |
| Review / approve | `payroll.approve` — approver, company admin, org admin/staff |
| Same person may hold both roles | Allowed for MVP; checks remain capability-based |
| Accountant client access | Company membership on that client only |
| Employer company access | Company membership only |
| ESS | Own employee record only (Stage G) |

Support impersonation is **not** implemented; see `docs/support-access-architecture.md`.

## Sprint 2 correction (implemented)

**Accountant Users** (firm invitations, optional invite-time client assignment, and post-accept assignment matrix) is included in the Sprint 2 correction sequence under `/accountant-users` and `PATCH /api/organization/members`.

Still out of scope for later sprints: Billing, Pay Groups management, Adjustments, Paystub memos, ROE engine, Year End, statutory calculations, CRA/T4 filing, direct deposit.
