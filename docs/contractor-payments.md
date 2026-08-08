# Contractor payments — separate from Run Payroll

## Architecture decision

**Do not merge contractor payments into the Employee Run Payroll wizard.** Keep them as two separate flows and two distinct record types (`PayRun` / payroll items vs `ContractorPayment`).

### Why they stay separate

1. **Different compliance categories.** Run Payroll exists to calculate CPP, EI, and tax withholding. That logic does not apply to contractors. Merging increases the risk of employee tax logic accidentally touching a contractor record (or vice versa).
2. **Different scheduling model.** Employee payroll is period-based (period start → period end → payment date, tied to CRA remittance timing). Contractor payments are invoice/terms-based (e.g. NET_30) — forcing them into the same pay-period structure does not fit.
3. **Cleaner audit and future T4A reporting.** Employee payroll history and contractor payment history must remain genuinely distinct record types, not two variants of the same “payroll run” object.

### What to share instead

- **Share the input component, not the workflow.** The `rate × quantity = amount` pattern used for Per Mile / Piece Work / Commission employees (see `RateQuantityAmount` and Enter Pay) is reused on the contractor payment screen.
- **Separate short flow:** select contractor → enter rate × quantity + description → save → show a payment receipt. Route: `/contractors/[id]/pay`.
- **Discoverability:** Dashboard Quick Action **Pay Contractors** sits next to **Run Payroll** and links to `/contractors` — same visibility, no shared compliance risk.

### Data model

- Payments remain rows on `ContractorPayment` scoped by `companyId` + `contractorId`.
- They are **not** rows inside a `PayRun`.
- Indexes already support T4A aggregation: `(companyId, taxYear)` and `(contractorId, paidOn)`.
- Company-wide history: `GET /api/contractors/payments` (+ UI `/contractors/payments`).
- Per-payment receipt: `/contractors/payments/[paymentId]` (print / save PDF).
- Future T4A filing (#17.9) must read these same `ContractorPayment` rows — aggregate sum(amount) per contractor per tax year — no remodel needed.
