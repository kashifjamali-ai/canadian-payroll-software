# Sprint 2 correction — test matrix

Baseline commit: `794ca4a`. Run against branch `sprint-2` with Postgres up and `npm run dev`.

Automated suite: `npm run test:sprint2` (requires app on `http://localhost:3000`).

| Area | Case | Expected | Autom. | Manual |
|---|---|---|---|---|
| Portal separation | Firm user with no client | Accountant Portal badge + firm nav | Partial (page GETs) | Yes |
| Portal separation | Enter client workspace | Employer Portal tasks + client banner | Partial | Yes |
| Portal separation | Firm routes while client active | Firm chrome; banner hidden | — | Yes |
| Portal separation | Back to Accountant Portal | Clears active company; firm dashboard | Partial (`clear-active`) | Yes |
| Client Directory | Search / filter / sort / paginate | Directory updates | — | Yes |
| Client Directory | Enter workspace / switch | Active company set; employer chrome | Partial | Yes |
| Accountant Users | Invite with clientIds | Pending shows clients; accept creates memberships | Extended | Yes |
| Accountant Users | Assign / remove client access | Memberships updated | Extended | Yes |
| Invitations | Employer Users Access vs Accountant Access | Separate pending lists by `purpose` | Extended | Yes |
| Invitations | Accept page | Shows org/company/clients; login hint | — | Yes |
| Payroll Action Center | Stage widgets + next actions | Matches pay run status | Partial | Yes |
| Enter Pay | Vacation payout save/reload | Persists on `PayrollItem` | Extended | Yes |
| Enter Pay | Hours / earnings / deductions / benefits | Separated controls; totals | — | Yes |
| Validation | Validate Selected | Scopes errors/warnings to selection | Extended | Yes |
| Bulk | Fill standard / clear selected | Affects selection only | — | Yes |
| Employees | Wizard SIN a11y + finalize | Masked SIN after save | Baseline | Yes |
| Reports | Payroll register + remittance summary | Read-only **estimate** labels; scoped to active company | Extended | Yes |
| Reports | Stubs (T4, vacation, exports) | Unavailable / Sprint 3 | Partial | Yes |
| Reports | Audit log available | Labels correct | Partial | Yes |
| Pay groups | CRUD under Company Settings | Tenant-scoped; assign on employee | Extended | Yes |
| Item library | CPP/EI toggles + audit | Company-scoped catalog | Extended | Yes |
| Payroll wizard | Exclude flagged; remittance before approve; request changes | Transitions + audit | Extended | Yes |
| Dashboard | Autopilot toggle | Persists foundation.autoRunEnabled | — | Yes |
| Users & access | Current members + invite | Members API + invite form | Extended | Yes |
| Company Settings | Accountant Access tab | Invite purpose `ACCOUNTANT_ACCESS` | Extended | Yes |
| Accountant connect | Existing independent employer + approval | **Partial** — not full cross-org flow | — | Confirm gap |
| MFA | Optional available; firm default-on | Optional complete; default-on follow-up | — | Confirm |
| Tenant isolation | Cross-company ID in API | Rejected / empty | Extended | Yes |
| RBAC | Viewer cannot PATCH settings / approve | 403 | Extended | Yes |
| Responsive | Final Acceptance: mobile/responsive layout passes (dashboard, Run Payroll, Add Employee, employee tabs at ≤720px) | Usable layout; approach = shared responsive polish | — | Yes |
| A11y | Skip link, modal focus trap, focus-visible | Keyboard operable | — | Yes |
| i18n | en-CA / pa-Guru-CA / zh-Hans-CA keys | `npm run i18n:check` | Yes | — |
| Out of scope | Statutory calc, ROE, CRA/T4, DD, billing | Not present | — | Confirm absent |

## Smoke pages (automated)

Employer: dashboard, employees, payroll, enter, review, complete, company-settings, reports, profile, security, health, locales.

Accountant: clients, accountant-users, organization-settings (after firm login in suite).
