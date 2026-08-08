"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { StatusBadge } from "@/components/shell/status-badge";
import { apiFetch } from "@/lib/auth/fetch";
import {
  mergePayCodeCatalog,
  sumLines,
  type PayCodeCatalog,
  type PayCodeDef,
  type PayCodeKind,
  type PayLineItem,
} from "@/lib/payroll/pay-codes";

type PayItem = {
  employeeId: string;
  name: string;
  payType: string;
  hourlyRate: number;
  salaryAmount: number;
  perMileRate: number | null;
  pieceRate: number;
  commissionRate: number | null;
  basePayAmount: number | null;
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
  lineItems: PayLineItem[];
  grossPreview: number | null;
};

type Warning = {
  code: string;
  message?: string;
  messageKey?: string;
  employeeId?: string;
  employeeName?: string;
};

type ValidateError = {
  code: string;
  message: string;
  employeeId?: string;
  employeeName?: string;
};

type EmployeeSeed = {
  id: string;
  name: string;
  payType: string;
  hourlyRate: number | null;
  salaryAmount: number | null;
  perMileRate: number | null;
  pieceRate?: number | null;
  commissionRate?: number | null;
  basePayAmount?: number | null;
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

function newLineId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `line-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function seedLinesFromScalars(partial: {
  bonusAmount?: number;
  commissionAmount?: number;
  expenseReimbursement?: number;
  otherIncome?: number;
  deductionAmount?: number;
  benefitAmount?: number;
  lineItems?: PayLineItem[] | null;
}): PayLineItem[] {
  if (Array.isArray(partial.lineItems) && partial.lineItems.length > 0) {
    return partial.lineItems.map((l) => ({ ...l }));
  }
  const lines: PayLineItem[] = [];
  const push = (kind: PayCodeKind, code: string, label: string, amount: number) => {
    if (amount > 0) {
      lines.push({ id: newLineId(), kind, code, label, amount });
    }
  };
  push("INCOME", "BONUS", "Bonus", Number(partial.bonusAmount || 0));
  push("INCOME", "COMMISSION", "Commission", Number(partial.commissionAmount || 0));
  push("INCOME", "EXPENSE", "Expense Reimbursement", Number(partial.expenseReimbursement || 0));
  push("INCOME", "OTHER_INCOME", "Other", Number(partial.otherIncome || 0));
  push("DEDUCTION", "OTHER_DED", "Other", Number(partial.deductionAmount || 0));
  push("BENEFIT", "OTHER_BEN", "Other", Number(partial.benefitAmount || 0));
  return lines;
}

function scalarsFromLines(lineItems: PayLineItem[], vacationPayout: number) {
  let bonusAmount = 0;
  let commissionAmount = 0;
  let expenseReimbursement = 0;
  let otherIncome = 0;
  for (const line of lineItems) {
    if (line.kind !== "INCOME") continue;
    const amt = Number(line.amount || 0);
    if (line.code === "BONUS") bonusAmount += amt;
    else if (line.code === "COMMISSION") commissionAmount += amt;
    else if (line.code === "EXPENSE") expenseReimbursement += amt;
    else otherIncome += amt;
  }
  return {
    bonusAmount,
    commissionAmount,
    expenseReimbursement,
    otherIncome,
    deductionAmount: sumLines(lineItems, "DEDUCTION"),
    benefitAmount: sumLines(lineItems, "BENEFIT"),
    vacationPayout,
  };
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
    commissionRate: emp.commissionRate ?? null,
    basePayAmount: emp.basePayAmount ?? null,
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
    lineItems: [],
    grossPreview: null,
  };
}

function primaryLabel(payType: string, t: (k: string) => string) {
  if (payType === "SALARY") return t("colSalaryPeriod");
  if (payType === "PER_MILE") return t("colMiles");
  if (payType === "PIECEWORK") return t("colPieceUnits");
  if (payType === "COMMISSION") return t("colSalesAmount");
  return t("colRegular");
}

function primaryValue(row: PayItem) {
  if (row.payType === "SALARY") return row.salaryPeriodAmount ?? 0;
  if (row.payType === "PER_MILE") return row.miles;
  if (row.payType === "PIECEWORK") return row.pieceUnits;
  if (row.payType === "COMMISSION") return row.commissionAmount;
  return row.regularHours;
}

function primaryPatch(row: PayItem, value: number): Partial<PayItem> {
  if (row.payType === "SALARY") return { salaryPeriodAmount: value };
  if (row.payType === "PER_MILE") return { miles: value };
  if (row.payType === "PIECEWORK") return { pieceUnits: value };
  if (row.payType === "COMMISSION") return { commissionAmount: value };
  return { regularHours: value };
}

function displayEnterRate(row: PayItem) {
  if (row.payType === "SALARY") return row.salaryAmount || 0;
  if (row.payType === "PER_MILE") return row.perMileRate || 0;
  if (row.payType === "PIECEWORK") return row.pieceRate || 0;
  if (row.payType === "COMMISSION") {
    const n = Number(row.commissionRate || 0);
    if (n > 1) return n;
    return Math.round(n * 10000) / 100;
  }
  return row.hourlyRate || 0;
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
    commissionRate: row.commissionRate,
    basePayAmount: row.basePayAmount,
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
    row.commissionAmount > 0 ||
    row.vacationHours > 0 ||
    row.statHolidayHours > 0 ||
    row.sickHours > 0 ||
    row.vacationPayout > 0 ||
    row.lineItems.some((l) => Number(l.amount) > 0)
  );
}

function warningKeyOf(w: Warning) {
  return w.messageKey ?? w.message ?? w.code;
}

function addableCodes(catalog: PayCodeCatalog, kind: PayCodeKind): PayCodeDef[] {
  const list =
    kind === "INCOME" ? catalog.income : kind === "DEDUCTION" ? catalog.deduction : catalog.benefit;
  const skip = new Set(["REGULAR", "SALARY", "HOURLY", "OVERTIME", "VACATION", "HOLIDAY"]);
  return list.filter((c) => !c.archived && (kind !== "INCOME" || !skip.has(c.code)));
}

export function EnterPayClient({ locale }: { locale: string }) {
  const t = useTranslations("enterPay");
  const tOptions = useTranslations("options");
  const tReview = useTranslations("payrollReview");
  const ta = useTranslations("payrollAction");
  const router = useRouter();
  const searchParams = useSearchParams();
  const focusId = searchParams.get("focus");

  const [items, setItems] = useState<PayItem[]>([]);
  const [payRunStatus, setPayRunStatus] = useState<string>("DRAFT");
  const [catalog, setCatalog] = useState<PayCodeCatalog>(() => mergePayCodeCatalog(null));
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
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [draftType, setDraftType] = useState<Record<string, string>>({});
  const [draftAmount, setDraftAmount] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/payroll/hours").then((r) => r.json()),
      fetch("/api/payroll/review")
        .then((r) => r.json())
        .catch(() => ({ warnings: [] })),
      fetch("/api/companies/current")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(([hours, review, companyRes]) => {
        setPayRunStatus(hours.status || "DRAFT");
        setWarnings(review.warnings || []);
        setCatalog(mergePayCodeCatalog(companyRes?.company?.payCodeCatalog ?? null));
        const saved = new Map<string, Partial<PayItem>>(
          (hours.items || []).map((i: PayItem) => [i.employeeId, i]),
        );
        const rows = (hours.activeEmployees || []).map((emp: EmployeeSeed) => {
          const existing = saved.get(emp.id);
          if (!existing) return emptyItem(emp);
          const lineItems = seedLinesFromScalars(existing);
          const scalars = scalarsFromLines(lineItems, Number(existing.vacationPayout || 0));
          return {
            ...emptyItem(emp),
            ...existing,
            name: emp.name,
            lineItems,
            ...scalars,
          } as PayItem;
        });
        setItems(rows);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!focusId || loading) return;
    setExpanded((prev) => new Set(prev).add(focusId));
    const el = document.getElementById(`pay-row-${focusId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [focusId, loading, items.length]);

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

  function friendlyError(e: ValidateError) {
    try {
      return ta(`error${e.code}` as "errorEMPTY_EARNINGS", { name: e.employeeName ?? "" });
    } catch {
      return e.message || e.code;
    }
  }

  function updateItem(employeeId: string, patch: Partial<PayItem>) {
    setDirty(true);
    setItems((prev) =>
      prev.map((row) => {
        if (row.employeeId !== employeeId) return row;
        const next = { ...row, ...patch };
        if (patch.lineItems || patch.vacationPayout != null) {
          const scalars = scalarsFromLines(next.lineItems, next.vacationPayout);
          return { ...next, ...scalars };
        }
        return next;
      }),
    );
  }

  function expandEmployee(employeeId: string) {
    setExpanded((prev) => new Set(prev).add(employeeId));
    requestAnimationFrame(() => {
      document.getElementById(`pay-row-${employeeId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    });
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

  function draftKey(employeeId: string, kind: PayCodeKind) {
    return `${employeeId}:${kind}`;
  }

  function addLine(employeeId: string, kind: PayCodeKind) {
    const key = draftKey(employeeId, kind);
    const code = draftType[key];
    const amount = parseFloat(draftAmount[key] || "0") || 0;
    if (!code || amount <= 0) {
      setMessage(t("chooseTypeAndAmount"));
      return;
    }
    const codes = addableCodes(catalog, kind);
    const def = codes.find((c) => c.code === code);
    if (!def) return;
    const row = items.find((i) => i.employeeId === employeeId);
    if (!row) return;
    const nextLines = [
      ...row.lineItems,
      { id: newLineId(), kind, code: def.code, label: def.label, amount },
    ];
    updateItem(employeeId, { lineItems: nextLines });
    setDraftAmount((prev) => ({ ...prev, [key]: "" }));
  }

  function removeLine(employeeId: string, lineId: string) {
    const row = items.find((i) => i.employeeId === employeeId);
    if (!row) return;
    updateItem(employeeId, { lineItems: row.lineItems.filter((l) => l.id !== lineId) });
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
        items: items.map((row) => {
          const scalars = scalarsFromLines(row.lineItems, row.vacationPayout);
          return {
            employeeId: row.employeeId,
            regularHours: row.regularHours,
            overtimeHours: row.overtimeHours,
            vacationHours: row.vacationHours,
            statHolidayHours: row.statHolidayHours,
            sickHours: row.sickHours,
            pieceUnits: row.pieceUnits,
            pieceRate: row.pieceRate,
            hourlyRate: row.hourlyRate,
            miles: row.miles,
            salaryPeriodAmount: row.salaryPeriodAmount,
            lineItems: row.lineItems,
            ...scalars,
          };
        }),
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

  function renderLineSection(row: PayItem, kind: PayCodeKind) {
    const lines = row.lineItems.filter((l) => l.kind === kind);
    const codes = addableCodes(catalog, kind);
    const key = draftKey(row.employeeId, kind);
    const title =
      kind === "INCOME" ? t("earningsLines") : kind === "DEDUCTION" ? t("deductionsTotal") : t("benefitsTotal");
    const addLabel =
      kind === "INCOME" ? t("addEarnings") : kind === "DEDUCTION" ? t("addDeduction") : t("addBenefit");

    return (
      <div className="pay-line-section stack">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <strong>{title}</strong>
          <span className="muted">{currency(sumLines(lines))}</span>
        </div>
        {lines.length === 0 ? <p className="muted">{t("noItems")}</p> : null}
        <ul className="pay-line-list">
          {lines.map((line) => (
            <li key={line.id}>
              <span>
                {line.label}
                {line.note ? ` — ${line.note}` : ""}
              </span>
              <strong>{currency(line.amount)}</strong>
              {editable ? (
                <button
                  type="button"
                  className="button-link"
                  onClick={() => removeLine(row.employeeId, line.id)}
                >
                  {t("removeLine")}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        {editable ? (
          <div className="pay-line-add">
            <label>
              <span className="muted">{t("chooseType")}</span>
              <select
                value={draftType[key] ?? ""}
                onChange={(e) => setDraftType((prev) => ({ ...prev, [key]: e.target.value }))}
              >
                <option value="">{t("chooseType")}</option>
                {codes.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="muted">{t("itemAmount")}</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={draftAmount[key] ?? ""}
                onChange={(e) => setDraftAmount((prev) => ({ ...prev, [key]: e.target.value }))}
              />
            </label>
            <button type="button" className="button-secondary" onClick={() => addLine(row.employeeId, kind)}>
              {addLabel}
            </button>
          </div>
        ) : null}
      </div>
    );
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
              <ul className="issue-list">
                {validation.errors.map((e, idx) => {
                  const targetId = e.employeeId ?? (selected.size === 1 ? [...selected][0] : null);
                  return (
                    <li key={`${e.code}-${e.employeeId ?? idx}`}>
                      <span>{friendlyError(e)}</span>
                      {targetId ? (
                        <button
                          type="button"
                          className="button-link"
                          onClick={() => expandEmployee(targetId)}
                        >
                          {ta("goFix")}
                        </button>
                      ) : selected.size > 0 ? (
                        <button
                          type="button"
                          className="button-link"
                          onClick={() => {
                            for (const id of selected) expandEmployee(id);
                          }}
                        >
                          {ta("goFix")}
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="badge ok">{ta("noBlocking")}</p>
          )}
          {warnings.length > 0 ? (
            <div>
              <strong>{t("warningLevel")}</strong>
              <ul className="issue-list">
                {warnings.map((w, idx) => (
                  <li key={`${w.code}-${w.employeeId ?? idx}`}>
                    <span>{warningText(w)}</span>
                    {w.employeeId ? (
                      <button
                        type="button"
                        className="button-link"
                        onClick={() => expandEmployee(w.employeeId!)}
                      >
                        {ta("goFix")}
                      </button>
                    ) : null}
                  </li>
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
          const earningsTotal = sumLines(row.lineItems, "INCOME") + row.vacationPayout;
          const hoursDisplay = primaryValue(row);
          return (
            <article key={row.employeeId} id={`pay-row-${row.employeeId}`} className="pay-row">
              <div className="pay-row-summary pay-row-summary-rich">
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
                <div className="pay-metric">
                  <span className="muted">{t("colHours")}</span>
                  <strong>{hoursDisplay}</strong>
                </div>
                <div className="pay-metric">
                  <span className="muted">{t("colVacation")}</span>
                  <strong>{row.vacationHours}</strong>
                </div>
                <div className="pay-metric">
                  <span className="muted">{t("earningsLines")}</span>
                  <strong>{currency(earningsTotal)}</strong>
                </div>
                <div className="pay-metric">
                  <span className="muted">{t("deductionsTotal")}</span>
                  <strong>{currency(row.deductionAmount)}</strong>
                </div>
                <div className="pay-metric">
                  <span className="muted">{t("benefitsTotal")}</span>
                  <strong>{currency(row.benefitAmount)}</strong>
                </div>
                <div className="payroll-gross-preview">
                  <span className="muted">{t("colGrossPreview")}</span>
                  <strong>{row.grossPreview != null ? currency(row.grossPreview) : "—"}</strong>
                </div>
                <StatusBadge label={t(status)} tone={STATUS_TONE[status]} />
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
                      <span>{t("colRate")}</span>
                      {row.payType === "COMMISSION" ? (
                        <span>
                          {displayEnterRate(row) > 0 ? `${displayEnterRate(row)}%` : "—"}
                        </span>
                      ) : row.payType === "SALARY" || row.payType === "PER_MILE" ? (
                        <span>{currency(displayEnterRate(row))}</span>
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
                    <label className="payroll-field compact">
                      <span>{t("colVacationPayout")}</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={!editable}
                        value={row.vacationPayout}
                        onChange={(e) =>
                          updateItem(row.employeeId, {
                            vacationPayout: parseFloat(e.target.value) || 0,
                          })
                        }
                      />
                    </label>
                  </div>

                  {renderLineSection(row, "INCOME")}
                  {renderLineSection(row, "DEDUCTION")}
                  {renderLineSection(row, "BENEFIT")}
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
            aria-label={t("clearSelection")}
            onClick={() => setSelected(new Set())}
          >
            ×
          </button>
        </div>
      ) : null}
    </section>
  );
}
