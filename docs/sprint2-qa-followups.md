# Sprint 2 QA follow-ups (consolidated report)

## #1 / #23 Compensation + Per Mile / Commission gross

**Resolved (reopened as #23; Enter Pay Quantity UX follow-up).** Root causes for Rate $0 / Gross $0 on Per Mile and Commission:

1. Enter Pay showed only `hourlyRate` / `salaryAmount` as Rate (cleared for those pay types).
2. Gross preview ignored miles / commission primary entry for those types (and double-counted commission extras).
3. `POST /api/payroll/hours` wiped scalar `commissionAmount` whenever `lineItems: []` was sent.
4. Fixed “Hours / units” + “Commission” columns appeared together (Commission auto-surfaced from COMMISSION employees’ primary field), so Per Mile miles were ambiguous.

Fixes: one dynamic Quantity column per pay type (Hours / Miles / Units / Sales amount; Salary has none), `mockGrossPreview` PER_MILE = rate×miles and COMMISSION = rate%×sales (+ optional base pay), hours API merges scalar earnings with line items. Review “Needs attention” is a banner + Flag-column warning (side panel removed).

Automated coverage:

- `compensation-clear-hourly-on-commission`
- `compensation-stale-hourly-not-restored`
- `compensation-overtime-multiplier-hourly`
- `employee-wizard-salary` / `employee-wizard-per-mile` / `employee-wizard-commission`
- `payroll-gross-per-mile-rate-times-miles`
- `payroll-gross-commission-rate-times-sales`

## #24 Payroll History View

**Resolved.** View links to `/payroll/history/[payRunId]` (read-only detail of that run’s items). Drafts still Resume to the wizard. Covered by `payroll-history-detail-readonly`.

## #3 Mobile / responsive

Phone-width (≤720px) fixes verified against Run Payroll, Add Employee, employee list/detail:

| Screen | Change |
|---|---|
| Employee list | Secondary columns (`col-optional`) hidden — keep Name / Status / Rate / Actions |
| Employee detail tabs | Full labels, `nowrap` + horizontal scroll (no “Com” truncation) |
| Filter / page header | Stack to one column; primary actions stretch for tap targets |
| Form grids | Compact grids → 1 column |
| Run Payroll | Stepper wraps; actions stretch (prior ≤900px rules) |
| Add Employee | Slim progress + single-column fields |

**Still out of scope:** full phone IA redesign / axe matrix.

## #4 Translation — concrete remaining backlog

As of this commit (`npm run i18n:check`):

| Locale | Identical-to-English strings | Largest namespaces |
|---|---|---|
| `pa-Guru-CA` | ~390 | `payrollWizard`, `company` (body copy), `nav` (firm chrome), `reports`, `employeeWizard`, `payrollComplete` |
| `zh-Hans-CA` | ~320 | `company`, `enterPay`, `payrollAction`, `accountantUsers`, `nav`, `reports` |

**Hard-fail critical set (CI):** employer nav chrome, company settings tabs, employee detail tabs, Actions menu, Payroll history title — must not match English.

**Still Beta (warnings only):** long help text under Company payroll settings, most payroll wizard copy in Punjabi, accountant-firm nav strings, many report/column labels.

Keep Beta locale badges until the table above is driven near zero and re-tested in a Punjabi session on Company Settings.

## Contractor record type (#17.9) — scope

**Size:** small–medium additive module (not a rebuild).

| Piece | Status |
|---|---|
| `Contractor` + `ContractorPayment` Prisma models | Done (migration `20260807190001`) |
| Permissions `contractor.view` / `contractor.manage` | Done |
| API list/create + record payments | Done |
| Employer UI `/contractors` + sidebar | Done |
| T4A slip generation / filing | **Not started** (depends on payments data + Sprint 3 filing) |
| Encrypted SIN at rest for individual contractors | Follow-up (currently optional `sinLast3` only) |

**Out of contractor model by design:** TD1, CPP/EI, vacation, pay groups, employee wizard.

## Reports taxonomy (#17) + Custom Report Builder (#19)

- Reports home uses the approved taxonomy list; each row navigates to a dedicated page (no bottom dump).
- Live: Pay Period register (`/reports/pay-period`) + PD7A (`/reports/pd7a`).
- Summary / detail / custom open `/reports/custom` (picker scope + approved column checkboxes + My reports).
- T4A catalog entry links to Contractors first (not bolted onto Employee).
- Audit remains a link to Company → Audit log only (single description line — no repeated expand panel).

## Contractor payments vs Run Payroll

See `docs/contractor-payments.md`. Payments stay on `ContractorPayment` with a dedicated `/contractors/[id]/pay` flow and dashboard **Pay Contractors** quick action. Shared UI building block: `RateQuantityAmount` (rate × quantity = amount).

## Pay stub (Sprint 4 — not now)

Target layout and section order are recorded in `docs/pay-stub-design-sprint4.md` with visual reference `docs/design/wagehub-paystub-reference.html`. Depends on the Sprint 3 calculation engine. Do not implement stub generation in Sprint 2.

## #21 Login centering

Auth layout uses full-width `auth-main` with flex centering; card uses `margin: 0 auto`.

## #22 Dashboard CTAs

One primary payroll CTA in Current payroll. Quick Actions keeps Add Employee only. Autopilot moved under Advanced settings with hint. Stats are a compact labeled row (no bordered boxes). Payroll history stays in sidebar only.

## #25 / #26 Employee detail forms

Employee Overview / Employment / Compensation / Tax / Banking / Vacation use `form-grid form-grid-compact` (Company Settings pattern). Shared input height for email/date/number.

## #28 Contractor wizard

4-step create wizard (Info → Tax & business → Payment terms → Review). Payments stay a separate flow after selecting a contractor. GST/HST fields added (`gstHstRegistered`, `gstHstNumber`).

## #17 / #27 Reports index

Reports home is a compact clickable taxonomy list; selecting a report opens that report’s detail only (Pay Period register + PD7A live; others link out or show Sprint 3 empty state).

## #29 Add Employee Quick Add

Default path is Quick Add (Personal → Compensation → Banking → Review) with slim progress. Complete profile path keeps all 9 steps. Hire date / position auto-default on Quick Add when blank.
