"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/shell/status-badge";
import { apiFetch } from "@/lib/auth/fetch";

type PayItem = {
  employeeId: string;
  name: string;
  payType: string;
  hourlyRate: number;
  salaryAmount: number;
  perMileRate: number | null;
  pieceRate: number;
  defaultRegularHours: number | null;
  overtimeMultiplier: number;
  regularHours: number;
  overtimeHours: number;
  miles: number;
  pieceUnits: number;
  salaryPeriodAmount: number | null;
  vacationHours: number;
  statHolidayHours: number;
  sickHours: number;
  bonusAmount: number;
  commissionAmount: number;
  vacationPayout: number;
  expenseReimbursement: number;
  otherIncome: number;
  deductionAmount: number;
  benefitAmount: number;
  grossPreview: number | null;
};

type Warning = {
  code: string;
  message?: string;
  messageKey?: string;
  employeeId?: string;
  employeeName?: string;
};

type ValidateError = { code: string; message: string };

type EmployeeSeed = {
  id: string;
  name: string;
  payType: string;
  hourlyRate: number | null;
  salaryAmount: number | null;
  perMileRate: number | null;
  pieceRate?: number | null;
  defaultRegularHours: number | null;
  overtimeMultiplier: number;
};

type RowStatus =
  | "statusNotStarted"
  | "statusIncomplete"
  | "statusNeedsAttention"
  | "statusReady"
  | "statusReviewed"
  | "statusLocked";

const STATUS_TONE: Record<RowStatus, "neutral" | "ok" | "warn" | "danger" | "info"> = {
  statusNotStarted: "neutral",
  statusIncomplete: "warn",
  statusNeedsAttention: "warn",
  statusReady: "ok",
  statusReviewed: "ok",
  statusLocked: "neutral",
};

type ItemModalKind = "earnings" | "deduction" | "benefit";

const EARNING_FIELDS = [
  ["bonusAmount", "colBonus"],
  ["commissionAmount", "colCommission"],
  ["vacationPayout", "colVacationPayout"],
  ["expenseReimbursement", "colExpense"],
  ["otherIncome", "colOther"],
] as const;
const DEDUCTION_FIELDS = [["deductionAmount", "colDeduction"]] as const;
const BENEFIT_FIELDS = [["benefitAmount", "colBenefit"]] as const;

function fieldsForKind(kind: ItemModalKind) {
  if (kind === "earnings") return EARNING_FIELDS;
  if (kind === "deduction") return DEDUCTION_FIELDS;
  return BENEFIT_FIELDS;
}

function emptyItem(emp: EmployeeSeed): PayItem {
  return {
    employeeId: emp.id,
    name: emp.name,
    payType: emp.payType,
    hourlyRate: emp.hourlyRate ?? 0,
    salaryAmount: emp.salaryAmount ?? 0,
    perMileRate: emp.perMileRate,
    pieceRate: emp.pieceRate ?? 0,
    defaultRegularHours: emp.defaultRegularHours,
    overtimeMultiplier: emp.overtimeMultiplier,
    regularHours: emp.defaultRegularHours ?? 0,
    overtimeHours: 0,
    miles: 0,
    pieceUnits: 0,
    salaryPeriodAmount: emp.payType === "SALARY" ? (emp.salaryAmount ?? 0) / 26 : null,
    vacationHours: 0,
    statHolidayHours: 0,
    sickHours: 0,
    bonusAmount: 0,
    commissionAmount: 0,
    vacationPayout: 0,
    expenseReimbursement: 0,
    otherIncome: 0,
    deductionAmount: 0,
    benefitAmount: 0,
    grossPreview: null,
  };
}

function primaryLabel(payType: string, t: (k: string) => string) {
  if (payType === "SALARY") return t("colSalaryPeriod");
  if (payType === "PER_MILE") return t("colMiles");
  if (payType === "PIECEWORK") return t("colPieceUnits");
  return t("colRegular");
}

function primaryValue(row: PayItem) {
  if (row.payType === "SALARY") return row.salaryPeriodAmount ?? 0;
  if (row.payType === "PER_MILE") return row.miles;
  if (row.payType === "PIECEWORK") return row.pieceUnits;
  return row.regularHours;
}

function primaryPatch(row: PayItem, value: number): Partial<PayItem> {
  if (row.payType === "SALARY") return { salaryPeriodAmount: value };
  if (row.payType === "PER_MILE") return { miles: value };
  if (row.payType === "PIECEWORK") return { pieceUnits: value };
  return { regularHours: value };
}

function seedFromRow(row: PayItem): EmployeeSeed {
  return {
    id: row.employeeId,
    name: row.name,
    payType: row.payType,
    hourlyRate: row.hourlyRate,
    salaryAmount: row.salaryAmount,
    perMileRate: row.perMileRate,
    pieceRate: row.pieceRate,
    defaultRegularHours: row.defaultRegularHours,
    overtimeMultiplier: row.overtimeMultiplier,
  };
}

function hasAnyEntry(row: PayItem) {
  return (
    row.regularHours > 0 ||
    row.overtimeHours > 0 ||
    row.miles > 0 ||
    row.pieceUnits > 0 ||
    (row.salaryPeriodAmount ?? 0) > 0 ||
    row.vacationHours > 0 ||
    row.statHolidayHours > 0 ||
    row.sickHours > 0 ||
    row.bonusAmount > 0 ||
    row.commissionAmount > 0 ||
    row.vacationPayout > 0 ||
    row.expenseReimbursement > 0 ||
    row.otherIncome > 0 ||
    row.deductionAmount > 0 ||
    row.benefitAmount > 0
  );
}

function categoryTotal(row: PayItem, kind: ItemModalKind) {
  return fieldsForKind(kind).reduce((sum, [field]) => sum + (row[field] as number), 0);
}

function warningKeyOf(w: Warning) {
  return w.messageKey ?? w.message ?? w.code;
}

export function EnterPayClient({ locale }: { locale: string }) {
  const t = useTranslations("enterPay");
  const tOptions = useTranslations("options");
  const tReview = useTranslations("payrollReview");
  const ta = useTranslations("payrollAction");
  const router = useRouter();

  const [items, setItems] = useState<PayItem[]>([]);
  const [payRunStatus, setPayRunStatus] = useState<string>("DRAFT");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [validation, setValidation] = useState<{
    checked: boolean;
    ok: boolean;
    errors: ValidateError[];
  }>({ checked: false, ok: false, errors: [] });
  const [message, setMessage] = useState<string | null>(null);
  const [modalFor, setModalFor] = useState<{ employeeId: string; kind: ItemModalKind } | null>(null);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/payroll/hours").then((r) => r.json()),
      fetch("/api/payroll/review")
        .then((r) => r.json())
        .catch(() => ({ warnings: [] })),
    ])
      .then(([hours, review]) => {
        setPayRunStatus(hours.status || "DRAFT");
        setWarnings(review.warnings || []);
        const saved = new Map((hours.items || []).map((i: PayItem) => [i.employeeId, i]));
        const rows = (hours.activeEmployees || []).map((emp: EmployeeSeed) => {
          const existing = saved.get(emp.id);
          return existing ? { ...emptyItem(emp), ...existing, name: emp.name } : emptyItem(emp);
        });
        setItems(rows);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const editable = payRunStatus === "DRAFT" || payRunStatus === "ENTER_PAY";

  const attentionIds = useMemo(() => {
    const ids = new Set<string>();
    for (const w of warnings) {
      if (w.employeeId) ids.add(w.employeeId);
    }
    return ids;
  }, [warnings]);

  const totalGross = useMemo(
    () => items.reduce((sum, i) => sum + (i.grossPreview ?? 0), 0),
    [items],
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((row) => row.name.toLowerCase().includes(q));
  }, [items, search]);

  const currency = (n: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);

  function rowStatus(row: PayItem): RowStatus {
    if (attentionIds.has(row.employeeId)) return "statusNeedsAttention";
    if (payRunStatus === "REVIEW") return "statusReviewed";
    if (!editable) return "statusLocked";
    if (row.grossPreview != null && row.grossPreview > 0) return "statusReady";
    if (hasAnyEntry(row)) return "statusIncomplete";
    return "statusNotStarted";
  }

  function payTypeLabel(code: string) {
    try {
      return tOptions(`payType.${code}`);
    } catch {
      return code;
    }
  }

  function statusLabel(code: string) {
    try {
      return tOptions(`payRunStatus.${code}`);
    } catch {
      return code;
    }
  }

  function warningText(w: Warning) {
    try {
      return tReview(warningKeyOf(w) as "warnMissingSin", { name: w.employeeName ?? "" });
    } catch {
      return warningKeyOf(w);
    }
  }

  function updateItem(employeeId: string, patch: Partial<PayItem>) {
    setDirty(true);
    setItems((prev) => prev.map((row) => (row.employeeId === employeeId ? { ...row, ...patch } : row)));
  }

  function toggleExpand(employeeId: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(employeeId)) next.delete(employeeId);
      else next.add(employeeId);
      return next;
    });
  }

  function toggleSelect(employeeId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(employeeId)) next.delete(employeeId);
      else next.add(employeeId);
      return next;
    });
  }

  function toggleSelectAllVisible() {
    setSelected((prev) => {
      const visibleIds = filteredItems.map((r) => r.employeeId);
      const allSelected = visibleIds.length > 0 && visibleIds.every((id) => prev.has(id));
      if (allSelected) {
        const next = new Set(prev);
        for (const id of visibleIds) next.delete(id);
        return next;
      }
      return new Set([...prev, ...visibleIds]);
    });
  }

  function fillStandard() {
    const targetIds = selected.size > 0 ? selected : null;
    if (targetIds && !window.confirm(t("confirmBulk", { count: targetIds.size }))) return;
    setDirty(true);
    setItems((prev) =>
      prev.map((row) => {
        if (targetIds && !targetIds.has(row.employeeId)) return row;
        if (row.payType === "SALARY") {
          return {
            ...row,
            salaryPeriodAmount:
              row.salaryPeriodAmount ||
              (row.salaryAmount != null ? Number((row.salaryAmount / 26).toFixed(2)) : 0),
          };
        }
        if (row.payType === "HOURLY" || !row.payType) {
          return { ...row, regularHours: row.defaultRegularHours ?? 40 };
        }
        return row;
      }),
    );
  }

  function clearAll() {
    setDirty(true);
    setItems((prev) => prev.map((row) => emptyItem(seedFromRow(row))));
  }

  function clearSelected() {
    if (selected.size === 0) return;
    if (!window.confirm(t("confirmBulk", { count: selected.size }))) return;
    setDirty(true);
    setItems((prev) =>
      prev.map((row) => (selected.has(row.employeeId) ? emptyItem(seedFromRow(row)) : row)),
    );
  }

  async function validateSelected() {
    if (selected.size === 0) {
      setMessage(t("selectToValidate"));
      return;
    }
    setSaving(true);
    setMessage(null);
    const res = await apiFetch("/api/payroll/validate", {
      method: "POST",
      body: JSON.stringify({ employeeIds: [...selected] }),
    });
    const data = await res.json();
    setSaving(false);
    setValidation({ checked: true, ok: Boolean(data.ok), errors: data.errors || [] });
    if (Array.isArray(data.warnings)) setWarnings(data.warnings);
  }

  async function save(submitForReview = false) {
    setSaving(true);
    setMessage(null);
    const response = await apiFetch("/api/payroll/hours", {
      method: "POST",
      body: JSON.stringify({
        items: items.map(({ employeeId, ...rest }) => ({
          employeeId,
          regularHours: rest.regularHours,
          overtimeHours: rest.overtimeHours,
          vacationHours: rest.vacationHours,
          statHolidayHours: rest.statHolidayHours,
          sickHours: rest.sickHours,
          bonusAmount: rest.bonusAmount,
          commissionAmount: rest.commissionAmount,
          vacationPayout: rest.vacationPayout,
          pieceUnits: rest.pieceUnits,
          pieceRate: rest.pieceRate,
          hourlyRate: rest.hourlyRate,
          miles: rest.miles,
          salaryPeriodAmount: rest.salaryPeriodAmount,
          expenseReimbursement: rest.expenseReimbursement,
          otherIncome: rest.otherIncome,
          deductionAmount: rest.deductionAmount,
          benefitAmount: rest.benefitAmount,
        })),
        submitForReview,
      }),
    });
    const data = await response.json();
    setSaving(false);
    if (!response.ok) {
      setMessage(data.error || t("saveFailed"));
      if (data.errors?.length) {
        setValidation({ checked: true, ok: false, errors: data.errors });
      }
      if (data.warnings?.length) {
        setWarnings(data.warnings);
      }
      return;
    }
    setDirty(false);
    if (submitForReview && data.redirectTo) {
      router.push(data.redirectTo);
      router.refresh();
    } else {
      setMessage(t("saved"));
      setValidation({ checked: false, ok: false, errors: [] });
      load();
    }
  }

  if (loading) return <p className="muted">{t("loading")}</p>;

  if (items.length === 0) {
    return (
      <section className="card stack">
        <h1>{t("title")}</h1>
        <p className="muted">{t("emptyBody")}</p>
        <Link href="/employees/new" className="button-primary">
          {t("addEmployee")}
        </Link>
      </section>
    );
  }

  const modalRow = modalFor ? items.find((i) => i.employeeId === modalFor.employeeId) : null;
  const allVisibleSelected =
    filteredItems.length > 0 && filteredItems.every((r) => selected.has(r.employeeId));

  return (
    <section className="stack enter-pay">
      <div className="page-header">
        <h1>{t("title")}</h1>
        <Link href="/payroll" className="button-link">
          {t("backToPayroll")}
        </Link>
      </div>

      {!editable ? (
        <div className="locked-banner stack">
          <span>{t("lockedBanner", { status: statusLabel(payRunStatus) })}</span>
          {payRunStatus === "REVIEW" ? (
            <div>
              <Link href="/payroll/review" className="button-link">
                {t("returnToEditing")}
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      {dirty && editable ? (
        <div className="alert warn" role="status">
          {t("unsavedWarning")}
        </div>
      ) : null}

      {validation.checked ? (
        <div className="validation-panel card">
          <h2>{t("validationTitle")}</h2>
          {validation.errors.length > 0 ? (
            <div>
              <strong>{t("blocking")}</strong>
              <ul>
                {validation.errors.map((e) => (
                  <li key={e.code}>{e.message}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="badge ok">{ta("noBlocking")}</p>
          )}
          {warnings.length > 0 ? (
            <div>
              <strong>{t("warningLevel")}</strong>
              <ul>
                {warnings.map((w, idx) => (
                  <li key={`${w.code}-${w.employeeId ?? idx}`}>{warningText(w)}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="search-bar">
        <label className="form-narrow">
          <span>{t("searchEmployees")}</span>
          <input
            type="search"
            placeholder={t("searchEmployees")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      {editable ? (
        <label className="checkbox-label">
          <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectAllVisible} />
          <span className="muted">{t("selectEmployee")}</span>
        </label>
      ) : null}

      <div className="payroll-rows">
        {filteredItems.map((row) => {
          const status = rowStatus(row);
          const rowWarnings = warnings.filter((w) => w.employeeId === row.employeeId);
          const isExpanded = expanded.has(row.employeeId);
          return (
            <article key={row.employeeId} className="pay-row">
              <div className="pay-row-summary">
                {editable ? (
                  <input
                    type="checkbox"
                    aria-label={t("selectEmployee")}
                    checked={selected.has(row.employeeId)}
                    onChange={() => toggleSelect(row.employeeId)}
                  />
                ) : (
                  <span />
                )}
                <div>
                  <strong>{row.name}</strong>
                  <div className="muted">{payTypeLabel(row.payType)}</div>
                </div>
                <StatusBadge label={t(status)} tone={STATUS_TONE[status]} />
                <label className="payroll-field compact">
                  <span>{t("colRate")}</span>
                  {row.payType === "SALARY" ? (
                    <span>{currency(row.salaryAmount)}</span>
                  ) : (
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={!editable}
                      value={row.payType === "PIECEWORK" ? row.pieceRate : row.hourlyRate}
                      onChange={(e) =>
                        updateItem(
                          row.employeeId,
                          row.payType === "PIECEWORK"
                            ? { pieceRate: parseFloat(e.target.value) || 0 }
                            : { hourlyRate: parseFloat(e.target.value) || 0 },
                        )
                      }
                    />
                  )}
                </label>
                <label className="payroll-field compact">
                  <span>{primaryLabel(row.payType, t)}</span>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    disabled={!editable}
                    value={primaryValue(row)}
                    onChange={(e) =>
                      updateItem(row.employeeId, primaryPatch(row, parseFloat(e.target.value) || 0))
                    }
                  />
                </label>
                <label className="payroll-field compact">
                  <span>{t("colOt")}</span>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    disabled={!editable}
                    value={row.overtimeHours}
                    onChange={(e) =>
                      updateItem(row.employeeId, { overtimeHours: parseFloat(e.target.value) || 0 })
                    }
                  />
                </label>
                <div className="payroll-gross-preview">
                  <span className="muted">{t("colGrossPreview")}</span>
                  <strong>{row.grossPreview != null ? currency(row.grossPreview) : "—"}</strong>
                </div>
                <button
                  type="button"
                  className="button-link"
                  aria-expanded={isExpanded}
                  onClick={() => toggleExpand(row.employeeId)}
                >
                  {isExpanded ? t("collapse") : t("expand")}
                </button>
              </div>

              {isExpanded ? (
                <div className="pay-row-detail stack">
                  {rowWarnings.length > 0 ? (
                    <div className="alert alert-warn stack">
                      <strong>{t("statusNeedsAttention")}</strong>
                      <ul>
                        {rowWarnings.map((w, idx) => (
                          <li key={`${w.code}-${idx}`}>{warningText(w)}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <div className="payroll-row-main">
                    <label className="payroll-field compact">
                      <span>{t("colVacation")}</span>
                      <input
                        type="number"
                        min="0"
                        step="0.25"
                        disabled={!editable}
                        value={row.vacationHours}
                        onChange={(e) =>
                          updateItem(row.employeeId, { vacationHours: parseFloat(e.target.value) || 0 })
                        }
                      />
                    </label>
                    <label className="payroll-field compact">
                      <span>{t("colStatHoliday")}</span>
                      <input
                        type="number"
                        min="0"
                        step="0.25"
                        disabled={!editable}
                        value={row.statHolidayHours}
                        onChange={(e) =>
                          updateItem(row.employeeId, {
                            statHolidayHours: parseFloat(e.target.value) || 0,
                          })
                        }
                      />
                    </label>
                    <label className="payroll-field compact">
                      <span>{t("colSick")}</span>
                      <input
                        type="number"
                        min="0"
                        step="0.25"
                        disabled={!editable}
                        value={row.sickHours}
                        onChange={(e) =>
                          updateItem(row.employeeId, { sickHours: parseFloat(e.target.value) || 0 })
                        }
                      />
                    </label>
                  </div>

                  <dl className="review-dl">
                    <dt>{t("earningsTotal")}</dt>
                    <dd>{currency(categoryTotal(row, "earnings"))}</dd>
                    <dt>{t("deductionsTotal")}</dt>
                    <dd>{currency(row.deductionAmount)}</dd>
                    <dt>{t("benefitsTotal")}</dt>
                    <dd>{currency(row.benefitAmount)}</dd>
                  </dl>

                  <div className="quick-actions">
                    {editable ? (
                      <>
                        <button
                          type="button"
                          className="button-secondary"
                          onClick={() => setModalFor({ employeeId: row.employeeId, kind: "earnings" })}
                        >
                          {t("addEarnings")}
                        </button>
                        <button
                          type="button"
                          className="button-secondary"
                          onClick={() => setModalFor({ employeeId: row.employeeId, kind: "deduction" })}
                        >
                          {t("addDeduction")}
                        </button>
                        <button
                          type="button"
                          className="button-secondary"
                          onClick={() => setModalFor({ employeeId: row.employeeId, kind: "benefit" })}
                        >
                          {t("addBenefit")}
                        </button>
                      </>
                    ) : (
                      <span className="badge neutral">{t("editPay")}</span>
                    )}
                  </div>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>

      <div className="card payroll-summary-bar">
        <span>{t("totalGrossPreview")}</span>
        <strong>{currency(totalGross)}</strong>
      </div>

      {editable ? (
        <div className="quick-actions">
          <button type="button" className="button-secondary" onClick={fillStandard}>
            {t("fillStandard")}
          </button>
          <button type="button" className="button-secondary" onClick={clearAll}>
            {t("clearAll")}
          </button>
          <button type="button" className="button-secondary" disabled={saving} onClick={() => save(false)}>
            {t("saveDraft")}
          </button>
          <button
            type="button"
            className="button-primary"
            disabled={saving}
            onClick={() => save(true)}
          >
            {t("saveAndReview")}
          </button>
        </div>
      ) : null}

      {message ? <p className="muted">{message}</p> : null}

      {editable && selected.size > 0 ? (
        <div className="bulk-bar">
          <strong>{t("bulkSelected", { count: selected.size })}</strong>
          <button type="button" className="button-secondary" onClick={fillStandard}>
            {t("fillStandard")}
          </button>
          <button type="button" className="button-secondary" onClick={clearSelected}>
            {t("clearSelected")}
          </button>
          <button type="button" className="button-secondary" disabled={saving} onClick={validateSelected}>
            {t("validateSelected")}
          </button>
          <button
            type="button"
            className="button-link"
            aria-label="Clear selection"
            onClick={() => setSelected(new Set())}
          >
            ×
          </button>
        </div>
      ) : null}

      <Modal
        open={modalFor != null}
        onClose={() => setModalFor(null)}
        title={
          modalFor?.kind === "earnings"
            ? t("addEarnings")
            : modalFor?.kind === "deduction"
              ? t("addDeduction")
              : t("addBenefit")
        }
      >
        {modalFor && modalRow ? (
          <div className="stack">
            <strong>{modalRow.name}</strong>
            {fieldsForKind(modalFor.kind).map(([field, labelKey]) => (
              <label key={field}>
                {t(labelKey)}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={modalRow[field]}
                  onChange={(e) =>
                    updateItem(modalRow.employeeId, { [field]: parseFloat(e.target.value) || 0 })
                  }
                />
              </label>
            ))}
            <p className="muted">
              {modalFor.kind === "earnings"
                ? t("earningsTotal")
                : modalFor.kind === "deduction"
                  ? t("deductionsTotal")
                  : t("benefitsTotal")}
              : {currency(categoryTotal(modalRow, modalFor.kind))}
            </p>
            <button type="button" className="button-primary" onClick={() => setModalFor(null)}>
              {t("saveItem")}
            </button>
          </div>
        ) : null}
      </Modal>
    </section>
  );
}
