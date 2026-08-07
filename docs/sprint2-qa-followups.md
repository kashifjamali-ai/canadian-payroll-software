# Sprint 2 QA follow-ups (consolidated report)

## #1 Compensation — Salary / Per Mile confirmation

**Resolved.** Mid-pass failures on salary/per-mile wizard saves were caused by `normalizeCompensationForPayType` writing `overtimeEligible: null` into a non-nullable Prisma `Boolean`. Fix: non-hourly types write `false`.

Automated coverage in `npm run test:sprint2`:

- `compensation-clear-hourly-on-commission`
- `compensation-stale-hourly-not-restored`
- `compensation-overtime-multiplier-hourly`
- `employee-wizard-salary`
- `employee-wizard-per-mile`

Manual re-check still useful: Hourly → save → Commission → save → Hourly (rate stays cleared); Salary and Per Mile persist independently.

## #3 Mobile / responsive — what “smoke polish” covered

**Approach chosen:** shared responsive polish on existing screens (not a separate mobile-only flow).

| Screen | Change |
|---|---|
| Auth / login | Horizontally centered auth card (`auth-main` + `auth-page`) — also #21 |
| Employee profile tabs | Horizontal scroll tab bar at ≤720px |
| Form grids | Compact grids collapse to 1 column at ≤720px; labels `min-width: 0` |
| Add Employee wizard | Progress fill line; existing single-column form-grid on narrow |
| Run Payroll wizard | Existing payroll stepper wraps at ≤900px (prior work) |
| Employer dashboard / tables | Existing filter-bar and table-wrap overflow rules |

**Still Partial:** no dedicated phone IA redesign; deep axe / device matrix still manual.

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

- Reports home uses the approved taxonomy list; live: Pay Period register + PD7A.
- Summary / detail / custom open `/reports/custom` (picker scope + approved column checkboxes + My reports).
- T4A catalog entry links to Contractors first (not bolted onto Employee).
- Audit remains a link to Company → Audit log only.

## #21 Login centering

Auth layout uses full-width `auth-main` with flex centering; card uses `margin: 0 auto`.
