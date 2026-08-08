# Pay stub design — Sprint 4 target (do not build in Sprint 2/3 UI work)

**Status:** Design reference only.  
**Depends on:** Sprint 3 statutory calculation engine (accurate CPP / EI / tax / net / YTD).  
**Visual mockup:** [`docs/design/wagehub-paystub-reference.html`](./design/wagehub-paystub-reference.html)

Do **not** implement pay stub PDF/HTML generation until Sprint 4. Until then, approve-flow copy may mention stubs as a future outcome, but do not ship a stub document that implies engine-grade precision.

---

## Section order (required)

Build sections in this exact order:

### 1. Header
- Company name
- Company address
- Business number (BN / RP account as shown on company tax accounts)
- Label: **Pay statement**
- Pay period covered (secondary line under the label is fine)

### 2. Employee block
- Employee name
- Employee number
- Employment type
- Masked SIN — show **only last 3 digits** (e.g. `SIN ***  *** 789`)

### 3. Pay period info
- Pay period dates
- Pay date
- Pay type
- Province of employment

### 4. Earnings table
Columns: Description · Hours/units · Rate · Current amount · YTD amount  
Include a **Gross pay** total row (current + YTD).

### 5. Deductions table
Rows (each with Current + YTD):
- CPP
- EI
- Federal tax
- Provincial tax (include province code in label when helpful, e.g. `Provincial tax (SK)`)

Include a **Total deductions** row (current + YTD).

### 6. Net pay
Visually prominent, **separated** from the tables above (highlighted band / callout — not just another table row). Matches the green net-pay band in the mockup.

### 7. Vacation section
When vacation is **accrued** (not paid each period):
- Accrual rate
- Amount accrued this period
- Running balance available

**Conditional — paid out each period:**  
If the employee’s vacation method is “paid out each period” (existing Payroll Configuration / employee vacation toggle), **replace** the balance UI with a **“Paid out this period”** line. Do not show a stale accrued balance.

### 8. Employer contributions section — optional / open question
Mockup shows employer-side CPP and EI beside Vacation.

> **Open decision (Kashif):** Should employer CPP/EI appear on the **employee-facing** pay statement, or stay **internal-only** (employer/accountant views, remittance, journal)?  
> Default until confirmed: treat as **optional** — implement behind a clear flag or omit from the employee stub and keep on internal payroll detail.

### 9. Footer
- Estimate disclaimer — reuse the existing wording pattern (same principle as PD7A / reports):  
  *Amounts shown are estimates for guidance only until the statutory engine is enabled.*  
  (Mockup example: “CPP, EI, tax, and net pay shown are estimates for guidance only until the statutory engine is enabled.”)
- Payroll run number (e.g. `PR-2026-000007`)
- Payment method (e.g. direct deposit ending ####)

---

## Precision / copy rules

- Keep estimate disclaimer language until Sprint 3’s real engine is live.
- Do **not** let the document imply more precision than the underlying numbers have (same principle already applied to PD7A naming and report estimate banners).
- Header badge in the mockup (“Estimate — not final until Sprint 3”) can stay while mock/estimate data is used; remove or soften only after engine-backed amounts are production-ready.

---

## Visual notes from the mockup

- Brand header band: dark green (`#085041`) with white / mint secondary text
- Max content width ~680px for screen/PDF single column
- Net pay callout uses success/surface highlight, larger type
- Two-column footer area for Vacation + Employer contributions (if employer section is included)

---

## Out of scope until Sprint 4

- Generating stubs on approve
- PDF download / email delivery
- YTD ledgers (needs engine + persisted period results)
- Employee self-serve stub history

Those can land in Sprint 4 once Sprint 3 amounts are trustworthy.
