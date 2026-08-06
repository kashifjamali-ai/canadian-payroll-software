"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { apiFetch } from "@/lib/auth/fetch";
import { mockGrossPreview, mockStatutoryPreview } from "@/lib/payroll/mock-calc";
import { PAYROLL_FREQUENCIES } from "@/lib/payroll-options";
import { PAYROLL_WIZARD_STEPS } from "@/lib/payroll/wizard-state";

type EmployeeRow = {
  id: string;
  name: string;
  payType: string;
  hourlyRate: number | null;
  salaryAmount: number | null;
  defaultRegularHours: number | null;
  paymentMethod?: string | null;
};

type PayItem = {
  employeeId: string;
  name: string;
  payType: string;
  hourlyRate: number;
  salaryAmount: number;
  defaultRegularHours: number | null;
  overtimeMultiplier?: number;
  regularHours: number;
  overtimeHours: number;
  vacationHours: number;
  statHolidayHours: number;
  bonusAmount: number;
  commissionAmount: number;
  vacationPayout: number;
  otherIncome: number;
  deductionAmount: number;
  benefitAmount: number;
  salaryPeriodAmount: number | null;
  grossPreview: number | null;
};

type WizardPayload = {
  payRun: {
    id: string;
    status: string;
    version?: number;
    locked?: boolean;
    payrollNumber?: string | null;
    payPeriod: {
      label: string;
      startDate: string;
      endDate: string;
      payDate: string;
    };
  };
  wizard: {
    step: number;
    maxReachedStep: number;
    payFrequency: string;
    selectedEmployeeIds: string[];
    locked: boolean;
  };
  employees: EmployeeRow[];
  items: PayItem[];
  totals: {
    gross: number;
    cpp: number;
    ei: number;
    tax: number;
    net: number;
    employerCost: number;
    employeeCount: number;
    estimateOnly: boolean;
  };
  warnings: Array<{
    code: string;
    message?: string;
    employeeId?: string;
    employeeName?: string;
  }>;
  errors: Array<{
    code: string;
    message: string;
    employeeId?: string;
    employeeName?: string;
  }>;
  validationOk?: boolean;
  finished?: boolean;
};

type ExtraKind =
  | "overtimeHours"
  | "vacationHours"
  | "statHolidayHours"
  | "bonusAmount"
  | "commissionAmount"
  | "otherIncome"
  | "benefitAmount"
  | "deductionAmount";

const EXTRA_OPTIONS: { kind: ExtraKind; labelKey: string; isHours?: boolean }[] = [
  { kind: "overtimeHours", labelKey: "extraOvertime", isHours: true },
  { kind: "vacationHours", labelKey: "extraVacation", isHours: true },
  { kind: "statHolidayHours", labelKey: "extraStatHoliday", isHours: true },
  { kind: "bonusAmount", labelKey: "extraBonus" },
  { kind: "commissionAmount", labelKey: "extraCommission" },
  { kind: "otherIncome", labelKey: "extraAllowance" },
  { kind: "benefitAmount", labelKey: "extraBenefit" },
  { kind: "deductionAmount", labelKey: "extraDeduction" },
];

function money(n: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);
}

function formatDate(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function recomputeGross(row: PayItem) {
  return mockGrossPreview({
    payType: row.payType,
    hourlyRate: row.hourlyRate,
    salaryAmount: row.salaryAmount,
    salaryPeriodAmount: row.salaryPeriodAmount,
    regularHours: row.regularHours,
    overtimeHours: row.overtimeHours,
    vacationHours: row.vacationHours,
    statHolidayHours: row.statHolidayHours,
    bonusAmount: row.bonusAmount,
    commissionAmount: row.commissionAmount,
    otherIncome: row.otherIncome,
    deductionAmount: row.deductionAmount,
    benefitAmount: row.benefitAmount,
    overtimeMultiplier: row.overtimeMultiplier ?? 1.5,
  });
}

export function PayrollWizardClient({ locale }: { locale: string }) {
  const t = useTranslations("payrollWizard");
  const tOptions = useTranslations("options");
  const tReview = useTranslations("payrollReview");
  const router = useRouter();
  const searchParams = useSearchParams();
  const stepParam = Number(searchParams.get("step") || 0);

  const [payload, setPayload] = useState<WizardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const [frequency, setFrequency] = useState("BIWEEKLY");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [items, setItems] = useState<PayItem[]>([]);
  const [extrasOpen, setExtrasOpen] = useState<Record<string, boolean>>({});
  const [addMenu, setAddMenu] = useState<Record<string, ExtraKind | "">>({});
  const [finished, setFinished] = useState(false);

  const applyPayload = useCallback((data: WizardPayload) => {
    setPayload(data);
    setFrequency(data.wizard.payFrequency || "BIWEEKLY");
    setSelected(new Set(data.wizard.selectedEmployeeIds || []));
    setItems(
      (data.items || []).map((row) => ({
        ...row,
        grossPreview: row.grossPreview ?? recomputeGross(row),
      })),
    );
    if (data.finished || data.payRun?.status === "COMPLETED" || data.wizard?.locked) {
      setFinished(Boolean(data.finished || data.payRun?.status === "COMPLETED"));
    }
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    fetch("/api/payroll/wizard")
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setMessage(data.error);
          return;
        }
        applyPayload(data);
      })
      .finally(() => setLoading(false));
  }, [applyPayload]);

  useEffect(() => {
    load();
  }, [load]);

  const step = payload?.wizard.step ?? 1;
  const locked = Boolean(payload?.wizard.locked || finished);

  useEffect(() => {
    if (!payload || !stepParam || stepParam < 1 || stepParam > 5) return;
    if (stepParam === step) return;
    if (stepParam > payload.wizard.maxReachedStep && !locked) return;
    // Soft navigate within already-reached steps without server round-trip spam
    setPayload((prev) =>
      prev ? { ...prev, wizard: { ...prev.wizard, step: stepParam } } : prev,
    );
  }, [stepParam, payload, step, locked]);

  const selectedEmployees = useMemo(
    () => (payload?.employees || []).filter((e) => selected.has(e.id)),
    [payload?.employees, selected],
  );

  const liveTotals = useMemo(() => {
    const base = items.reduce(
      (acc, row) => {
        const statutory = mockStatutoryPreview(row.grossPreview ?? recomputeGross(row));
        acc.gross += statutory.grossPay;
        acc.cpp += statutory.cpp;
        acc.ei += statutory.ei;
        acc.tax += statutory.tax;
        acc.net += statutory.netPay;
        acc.employerCost += statutory.employerCost;
        return acc;
      },
      { gross: 0, cpp: 0, ei: 0, tax: 0, net: 0, employerCost: 0 },
    );
    return { ...base, employeeCount: items.length, estimateOnly: true };
  }, [items]);

  function freqLabel(value: string) {
    const found = PAYROLL_FREQUENCIES.find((f) => f.value === value);
    if (!found) return value;
    try {
      return tOptions(found.labelKey);
    } catch {
      return value;
    }
  }

  function payTypeLabel(code: string) {
    try {
      return tOptions(`payType.${code}`);
    } catch {
      return code;
    }
  }

  function warningText(w: { code: string; message?: string; employeeName?: string }) {
    const key = w.message?.startsWith("warn") ? w.message : null;
    if (key) {
      try {
        return tReview(key as "warnMissingSin", { name: w.employeeName ?? "" });
      } catch {
        /* fall through */
      }
    }
    return w.message || w.code;
  }

  async function onFrequencyChange(value: string) {
    setFrequency(value);
    setBusy(true);
    setMessage(null);
    const res = await apiFetch("/api/payroll/wizard", {
      method: "PATCH",
      body: JSON.stringify({
        saveOnly: true,
        step: 1,
        payFrequency: value,
        selectedEmployeeIds: Array.from(selected),
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || t("saveFailed"));
      return;
    }
    applyPayload(data);
    setSavedAt(new Date().toISOString());
  }

  async function saveProgress(next?: {
    step?: number;
    payFrequency?: string;
    selectedEmployeeIds?: string[];
  }) {
    setBusy(true);
    setMessage(null);
    const res = await apiFetch("/api/payroll/wizard", {
      method: "PATCH",
      body: JSON.stringify({
        saveOnly: true,
        step: next?.step ?? step,
        payFrequency: next?.payFrequency ?? frequency,
        selectedEmployeeIds: next?.selectedEmployeeIds ?? Array.from(selected),
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || t("saveFailed"));
      return false;
    }
    applyPayload(data);
    setSavedAt(new Date().toISOString());
    return true;
  }

  async function saveEntries() {
    if (items.length === 0) return true;
    const res = await apiFetch("/api/payroll/hours", {
      method: "POST",
      body: JSON.stringify({
        items: items.map((row) => ({
          employeeId: row.employeeId,
          regularHours: row.regularHours,
          overtimeHours: row.overtimeHours,
          vacationHours: row.vacationHours,
          statHolidayHours: row.statHolidayHours,
          sickHours: 0,
          bonusAmount: row.bonusAmount,
          commissionAmount: row.commissionAmount,
          vacationPayout: row.vacationPayout,
          expenseReimbursement: 0,
          otherIncome: row.otherIncome,
          deductionAmount: row.deductionAmount,
          benefitAmount: row.benefitAmount,
          salaryPeriodAmount: row.salaryPeriodAmount,
          hourlyRate: row.hourlyRate,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error || t("saveFailed"));
      return false;
    }
    return true;
  }

  async function goBack() {
    setBusy(true);
    setMessage(null);
    if (step === 3) {
      await saveEntries();
    }
    const res = await apiFetch("/api/payroll/wizard", {
      method: "POST",
      body: JSON.stringify({
        action: "back",
        step,
        payFrequency: frequency,
        selectedEmployeeIds: Array.from(selected),
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || t("saveFailed"));
      return;
    }
    applyPayload(data);
    router.replace(`/payroll?step=${data.wizard.step}`);
  }

  async function goNext() {
    setBusy(true);
    setMessage(null);
    try {
      if (step === 2 && selected.size === 0) {
        setMessage(t("selectEmployeesRequired"));
        return;
      }
      if (step === 3) {
        const ok = await saveEntries();
        if (!ok) return;
      }

      const res = await apiFetch("/api/payroll/wizard", {
        method: "POST",
        body: JSON.stringify({
          action: "advance",
          step,
          payFrequency: frequency,
          selectedEmployeeIds: Array.from(selected),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data.error || t("continueFailed"));
        if (data.wizard || data.payRun) applyPayload(data as WizardPayload);
        return;
      }
      applyPayload(data as WizardPayload);
      setSavedAt(new Date().toISOString());
      router.replace(`/payroll?step=${data.wizard.step}`);
    } catch {
      setMessage(t("continueFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    setBusy(true);
    setMessage(null);
    const res = await apiFetch("/api/payroll/wizard", {
      method: "POST",
      body: JSON.stringify({
        action: "approve",
        expectedVersion: payload?.payRun.version,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || t("approveFailed"));
      return;
    }
    applyPayload(data);
    setFinished(true);
  }

  function patchItem(employeeId: string, patch: Partial<PayItem>) {
    setItems((prev) =>
      prev.map((row) => {
        if (row.employeeId !== employeeId) return row;
        const next = { ...row, ...patch };
        next.grossPreview = recomputeGross(next);
        return next;
      }),
    );
  }

  function toggleAll(checked: boolean) {
    if (!payload) return;
    setSelected(checked ? new Set(payload.employees.map((e) => e.id)) : new Set());
  }

  function toggleOne(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  if (loading || !payload) {
    return <p className="muted">{t("loading")}</p>;
  }

  const period = payload.payRun.payPeriod;
  const warnings = (payload.warnings || []).filter((w) =>
    ["MISSING_SIN", "MISSING_BANKING", "MISSING_TD1", "HIGH_OVERTIME", "NEGATIVE_EARNINGS"].some(
      (code) => w.code.includes(code),
    ),
  );

  return (
    <section className="stack payroll-wizard">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <Link href="/payroll/complete" className="button-link">
            {t("viewHistory")}
          </Link>
        }
      />

      <div className="payroll-wizard-progress" aria-live="polite">
        <p className="payroll-wizard-progress-label">
          {t("stepOf", { current: step, total: 5 })}
        </p>
        <ol className="payroll-wizard-stepper" aria-label={t("stepsLabel")}>
          {PAYROLL_WIZARD_STEPS.map((key, idx) => {
            const n = idx + 1;
            const done = n < step || finished;
            const active = n === step && !finished;
            return (
              <li key={key} data-active={active} data-done={done}>
                <span className="payroll-wizard-marker" aria-hidden>
                  {done ? "✓" : n}
                </span>
                <span>{t(`steps.${key}`)}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {message ? (
        <p className="banner-warn" role="alert">
          {message}
        </p>
      ) : null}
      {savedAt && !message ? (
        <p className="muted payroll-wizard-saved" role="status">
          {t("autoSaved")}
        </p>
      ) : null}

      <div className="card stack payroll-wizard-panel">
        {finished || (locked && step === 5 && payload.payRun.status === "COMPLETED") ? (
          <div className="stack">
            <h2>{t("finishTitle")}</h2>
            <p className="muted">{t("finishBody")}</p>
            <ul className="checklist">
              <li>{t("finishApprove")}</li>
              <li>{t("finishStubs")}</li>
              <li>{t("finishJournal")}</li>
            </ul>
            {payload.payRun.payrollNumber ? (
              <p>
                {t("payrollNumber")}: <strong>{payload.payRun.payrollNumber}</strong>
              </p>
            ) : null}
            <div className="wizard-actions">
              <Link href="/dashboard" className="button-primary">
                {t("backToDashboard")}
              </Link>
              <Link href="/payroll/complete" className="button-secondary">
                {t("viewHistory")}
              </Link>
            </div>
          </div>
        ) : null}

        {!finished && step === 1 ? (
          <div className="stack">
            <h2>{t("payGroupTitle")}</h2>
            <p className="muted">{t("payGroupHelp")}</p>
            <div className="payroll-choice-list" role="radiogroup" aria-label={t("payGroupTitle")}>
              {PAYROLL_FREQUENCIES.map((opt) => (
                <label
                  key={opt.value}
                  className="payroll-choice"
                  data-selected={frequency === opt.value}
                >
                  <input
                    type="radio"
                    name="payFrequency"
                    value={opt.value}
                    checked={frequency === opt.value}
                    disabled={locked || busy}
                    onChange={() => void onFrequencyChange(opt.value)}
                  />
                  <span>{freqLabel(opt.value)}</span>
                </label>
              ))}
            </div>
            <dl className="review-dl">
              <dt>{t("payPeriod")}</dt>
              <dd>
                {formatDate(period.startDate, locale)} – {formatDate(period.endDate, locale)}
              </dd>
              <dt>{t("paymentDate")}</dt>
              <dd>{formatDate(period.payDate, locale)}</dd>
              <dt>{t("selectedGroup")}</dt>
              <dd>{freqLabel(frequency)}</dd>
            </dl>
            <p className="field-hint">{t("periodHint")}</p>
          </div>
        ) : null}

        {!finished && step === 2 ? (
          <div className="stack">
            <h2>{t("employeesTitle")}</h2>
            <p className="muted">{t("employeesHelp")}</p>
            <div className="inline-actions">
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={
                    payload.employees.length > 0 && selected.size === payload.employees.length
                  }
                  disabled={locked || payload.employees.length === 0}
                  onChange={(e) => toggleAll(e.target.checked)}
                />
                {t("selectAll")}
              </label>
              <span className="muted">
                {t("selectedCount", { count: selected.size, total: payload.employees.length })}
              </span>
            </div>
            {payload.employees.length === 0 ? (
              <div className="stack">
                <p className="muted">{t("noEmployees")}</p>
                <Link href="/employees/new" className="button-secondary">
                  {t("addEmployee")}
                </Link>
              </div>
            ) : (
              <ul className="payroll-employee-list">
                {payload.employees.map((emp) => (
                  <li key={emp.id}>
                    <label className="payroll-employee-row">
                      <input
                        type="checkbox"
                        checked={selected.has(emp.id)}
                        disabled={locked}
                        onChange={(e) => toggleOne(emp.id, e.target.checked)}
                      />
                      <span className="payroll-employee-name">{emp.name}</span>
                      <span className="muted">{payTypeLabel(emp.payType)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {!finished && step === 3 ? (
          <div className="stack">
            <h2>{t("enterTitle")}</h2>
            <p className="muted">{t("enterHelp")}</p>
            {items.length === 0 ? (
              <p className="muted">{t("enterEmpty")}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table payroll-enter-grid">
                  <thead>
                    <tr>
                      <th>{t("colEmployee")}</th>
                      <th>{t("colPrimary")}</th>
                      <th>{t("colGross")}</th>
                      <th>{t("colExtras")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => {
                      const isSalary = row.payType === "SALARY";
                      const open = extrasOpen[row.employeeId];
                      return (
                        <tr key={row.employeeId}>
                          <td>
                            <div className="stack-xs">
                              <strong>{row.name}</strong>
                              <span className="muted">{payTypeLabel(row.payType)}</span>
                            </div>
                          </td>
                          <td>
                            <label className="stack-xs">
                              <span className="muted">
                                {isSalary ? t("salaryAmount") : t("regularHours")}
                              </span>
                              <input
                                type="number"
                                min={0}
                                step={isSalary ? 0.01 : 0.25}
                                disabled={locked}
                                value={
                                  isSalary
                                    ? (row.salaryPeriodAmount ?? 0)
                                    : row.regularHours
                                }
                                onChange={(e) => {
                                  const value = Number(e.target.value) || 0;
                                  patchItem(
                                    row.employeeId,
                                    isSalary
                                      ? { salaryPeriodAmount: value }
                                      : { regularHours: value },
                                  );
                                }}
                              />
                            </label>
                          </td>
                          <td>{money(row.grossPreview ?? 0, locale)}</td>
                          <td>
                            <div className="stack-xs">
                              {!open ? (
                                <button
                                  type="button"
                                  className="button-link"
                                  disabled={locked}
                                  onClick={() =>
                                    setExtrasOpen((prev) => ({
                                      ...prev,
                                      [row.employeeId]: true,
                                    }))
                                  }
                                >
                                  {t("addExtra")}
                                </button>
                              ) : (
                                <>
                                  <div className="inline-actions">
                                    <select
                                      value={addMenu[row.employeeId] || ""}
                                      disabled={locked}
                                      onChange={(e) =>
                                        setAddMenu((prev) => ({
                                          ...prev,
                                          [row.employeeId]: e.target.value as ExtraKind | "",
                                        }))
                                      }
                                    >
                                      <option value="">{t("chooseExtra")}</option>
                                      {EXTRA_OPTIONS.map((opt) => (
                                        <option key={opt.kind} value={opt.kind}>
                                          {t(opt.labelKey)}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  {EXTRA_OPTIONS.filter((opt) => Number(row[opt.kind] || 0) > 0 || addMenu[row.employeeId] === opt.kind).map(
                                    (opt) => (
                                      <label key={opt.kind} className="stack-xs">
                                        <span className="muted">{t(opt.labelKey)}</span>
                                        <input
                                          type="number"
                                          min={0}
                                          step={opt.isHours ? 0.25 : 0.01}
                                          disabled={locked}
                                          value={Number(row[opt.kind] || 0)}
                                          onChange={(e) =>
                                            patchItem(row.employeeId, {
                                              [opt.kind]: Number(e.target.value) || 0,
                                            } as Partial<PayItem>)
                                          }
                                        />
                                      </label>
                                    ),
                                  )}
                                  <button
                                    type="button"
                                    className="button-link"
                                    onClick={() =>
                                      setExtrasOpen((prev) => ({
                                        ...prev,
                                        [row.employeeId]: false,
                                      }))
                                    }
                                  >
                                    {t("doneExtras")}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="muted">
              {t("selectedCount", {
                count: selectedEmployees.length || items.length,
                total: payload.employees.length,
              })}
            </p>
          </div>
        ) : null}

        {!finished && step === 4 ? (
          <div className="stack">
            <h2>{t("reviewTitle")}</h2>
            <p className="muted">{t("reviewHelp")}</p>
            <dl className="payroll-totals">
              <div>
                <dt>{t("grossPay")}</dt>
                <dd>{money(liveTotals.gross, locale)}</dd>
              </div>
              <div>
                <dt>{t("cpp")}</dt>
                <dd>{money(liveTotals.cpp, locale)}</dd>
              </div>
              <div>
                <dt>{t("ei")}</dt>
                <dd>{money(liveTotals.ei, locale)}</dd>
              </div>
              <div>
                <dt>{t("tax")}</dt>
                <dd>{money(liveTotals.tax, locale)}</dd>
              </div>
              <div>
                <dt>{t("netPay")}</dt>
                <dd>{money(liveTotals.net, locale)}</dd>
              </div>
              <div>
                <dt>{t("employerCost")}</dt>
                <dd>{money(liveTotals.employerCost, locale)}</dd>
              </div>
            </dl>
            <p className="field-hint">{t("estimateNote")}</p>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t("colEmployee")}</th>
                    <th>{t("grossPay")}</th>
                    <th>{t("netPay")}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => {
                    const statutory = mockStatutoryPreview(row.grossPreview ?? 0);
                    return (
                      <tr key={row.employeeId}>
                        <td>{row.name}</td>
                        <td>{money(statutory.grossPay, locale)}</td>
                        <td>{money(statutory.netPay, locale)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {warnings.length > 0 ? (
              <div className="stack">
                <h3>{t("warningsTitle")}</h3>
                <ul className="issue-list">
                  {warnings.map((w, idx) => (
                    <li key={`${w.code}-${w.employeeId || idx}`}>{warningText(w)}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="muted">{t("noWarnings")}</p>
            )}
          </div>
        ) : null}

        {!finished && step === 5 ? (
          <div className="stack">
            <h2>{t("approveTitle")}</h2>
            <p className="muted">{t("approveHelp")}</p>
            <dl className="review-dl">
              <dt>{t("payPeriod")}</dt>
              <dd>
                {formatDate(period.startDate, locale)} – {formatDate(period.endDate, locale)}
              </dd>
              <dt>{t("paymentDate")}</dt>
              <dd>{formatDate(period.payDate, locale)}</dd>
              <dt>{t("selectedGroup")}</dt>
              <dd>{freqLabel(frequency)}</dd>
              <dt>{t("employeesLabel")}</dt>
              <dd>{liveTotals.employeeCount}</dd>
              <dt>{t("netPay")}</dt>
              <dd>{money(liveTotals.net, locale)}</dd>
              <dt>{t("employerCost")}</dt>
              <dd>{money(liveTotals.employerCost, locale)}</dd>
            </dl>
            <ul className="checklist checklist-pending">
              <li>{t("willApprove")}</li>
              <li>{t("willStubs")}</li>
              <li>{t("willJournal")}</li>
            </ul>
            <p className="field-hint">{t("approveLockNote")}</p>
          </div>
        ) : null}
      </div>

      {!finished ? (
        <div className="payroll-wizard-actions">
          <button
            type="button"
            className="button-secondary"
            disabled={busy || step <= 1 || locked}
            onClick={() => void goBack()}
          >
            {t("back")}
          </button>
          <div className="inline-actions">
            <button
              type="button"
              className="button-link"
              disabled={busy || locked}
              onClick={() =>
                void (async () => {
                  if (step === 3) await saveEntries();
                  await saveProgress();
                })()
              }
            >
              {t("saveContinueLater")}
            </button>
            {step < 5 ? (
              <button
                type="button"
                className="button-primary"
                disabled={busy || locked}
                onClick={() => void goNext()}
              >
                {t("next")}
              </button>
            ) : (
              <button
                type="button"
                className="button-primary"
                disabled={busy || locked}
                onClick={() => void approve()}
              >
                {t("approveProcess")}
              </button>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
