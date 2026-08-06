# Payroll status mapping (temporary DB ↔ domain)

WageHub product vocabulary (API and customer UI):

| Domain status | Meaning |
|---|---|
| `DRAFT` | Payroll created; not yet in enter-pay |
| `ENTER_PAY` | Hours/earnings entry |
| `REVIEW` | Submitted for review / approval |
| `APPROVED` | Approved; processing may follow |
| `COMPLETED` | Workflow approved and locked — **not** a bank deposit |
| `VOIDED` | Voided |
| `REVERSED` | Reversed (foundation; may share DB storage temporarily) |
| `ADJUSTMENT` | Adjustment run kind / draft adjustment |

## Database (`PayRunStatus` Prisma enum) → domain

| Database value | Domain status | Notes |
|---|---|---|
| `DRAFT` | `DRAFT` | Direct |
| `HOURS_ENTRY` | `ENTER_PAY` | Legacy name; never show in UI |
| `PREVIEW` | `ENTER_PAY` | Treated as enter-pay |
| `REVIEW` | `REVIEW` | Direct |
| `APPROVED` | `APPROVED` | Direct |
| `PROCESSING` | `APPROVED` | Still in approved pipeline until locked |
| `FINALIZED` | `COMPLETED` | Locked workflow; not a payment |
| `PAID` | `COMPLETED` | **Legacy mock.** Flag `legacyMockPaid`. Do not present as a real payment |
| `VOID` | `VOIDED` | Direct |

## Domain → preferred database write

| Domain | Written as |
|---|---|
| `DRAFT` | `DRAFT` |
| `ENTER_PAY` | `HOURS_ENTRY` |
| `REVIEW` | `REVIEW` |
| `APPROVED` | `APPROVED` |
| `COMPLETED` | `FINALIZED` |
| `VOIDED` | `VOID` |
| `REVERSED` | `VOID` (temporary until additive `REVERSED` enum) |
| `ADJUSTMENT` | New run with `PayRunKind` adjustment + `DRAFT` |

## Rules

- Do not expose `HOURS_ENTRY`, `FINALIZED`, or `PAID` in customer-facing UI.
- Do not call a payroll **Paid** unless an actual payment event exists.
- `COMPLETED` means the payroll workflow was approved and locked, not that funds were deposited.
- A physical PostgreSQL enum cleanup requires a separate approved migration.
