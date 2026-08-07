# Sprint 2 acceptance package (correction sequence)

> **Foundation Guide acceptance** (Complete / Partial / Not Implemented / Out of Scope) lives in  
> [`docs/sprint2-foundation-acceptance.md`](./sprint2-foundation-acceptance.md).  
> Use that matrix for WageHub Sprint 2 Foundation Guide sign-off — do not mark every item Done.

## Baseline

- Branch: `sprint-2`
- Baseline commit: `794ca4a` — Initial WageHub Sprint 2 codebase
- Correction work is additive on top of baseline (no reset/rebuild of Sprint 2 foundations)

## Correction delivery status

| Item | Status | Notes |
|---|---|---|
| Portal separation and client context banner | Complete | Path-aware `AppShell`; clear-active on Back; firm routes keep accountant chrome |
| Client Directory and switching | Complete | Existing directory + switcher retained; dashboard pending invites → Accountant Users |
| Accountant Users and client assignments | Complete | Invite-time `clientIds`, role change, remove client access |
| Client and accountant invitation workflows | Complete | `purpose` + `assignedClientIds`; accept applies client memberships; settings lists split |
| Payroll Overview Action Center | Complete | Retained Action Center; polish only |
| Enter Pay redesign | Partial | Vacation payout + rate persistence fixed; still single surface with sectioned modals |
| Hours / earnings / deductions / benefits separation | Partial | UI separation via fields/modals; not multi-page; amounts not multi-line item tables |
| Validation and bulk actions | Complete | Validate Selected scopes `employeeIds`; bulk fill improved for salary |
| Employees and wizard polish | Complete | SIN placeholder/i18n + aria-describedby |
| Reports and Company Settings (Accountant Access) | Complete | Reports foundation unchanged; Accountant Access invites filtered by purpose |
| Responsive and accessibility | Partial | Skip link, focus ring, reduced motion, modal focus trap; deeper axe audit still manual |
| Full test matrix | Complete | `docs/sprint2-test-matrix.md` + extended `verify-sprint2.mjs` |
| Formal Sprint 2 acceptance package | Complete | This document |

## Out of scope (explicit)

Statutory calculations, ROE submission, CRA filing, T4 filing, direct deposit, billing, payment processing.

## Database changes (correction)

Migration `20260806010001_invitation_purpose_clients`:

- `Invitation.purpose` (TEXT, nullable) — `EMPLOYER_USER` \| `ACCOUNTANT_ACCESS` \| `FIRM_USER`
- `Invitation.assignedClientIds` (JSONB, nullable) — string[] company IDs

## API changes

- `POST /api/invitations` — accepts `purpose`, `clientIds`
- `GET /api/invitations` — returns `purpose`, `clientIds`
- `GET/POST /api/invitations/accept` — returns client names; creates company memberships from `assignedClientIds`
- `POST /api/payroll/hours` — persists `vacationPayout` (+ rates already supported)
- `POST /api/payroll/validate` — optional `{ employeeIds }` scope

## Permission changes

None. Existing `org.invite`, `org.members.manage`, `company.invite`, `payroll.enter`, `payroll.view` continue to gate these flows.

## How to verify

```powershell
docker compose up -d
npm run prisma:migrate
npm run dev
# other terminal
npm run test:sprint2
npm run i18n:check
```

## Test results (this delivery)

| Check | Result |
|---|---|
| `npm run i18n:check` | PASS (850 keys × 3 locales) |
| `npm run build` | PASS (Next.js 15 production build) |
| `npm run test:sprint2` | PASS (all cases, including vacation payout, validate selected, firm invite clientIds, clear-active, accountant pages) |

## Screenshots

UI screenshots are not auto-captured in CI. Capture manually after local run and store under `docs/sprint2-screenshots/` if attaching to sign-off:

1. Accountant Portal — Client Directory
2. Client context banner inside client workspace
3. Accountant Users — invite with client checkboxes
4. Company Settings → Accountant Access
5. Payroll Action Center
6. Enter Pay — earnings/deduction/benefit sections
7. Mobile/narrow Enter Pay layout

## Sign-off

| Role | Name | Date | Result |
|---|---|---|---|
| Product owner | | | Accept / Changes requested |
| Engineering | | | Ready for acceptance |
