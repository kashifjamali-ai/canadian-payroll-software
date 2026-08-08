"use client";

import { FormEvent, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { apiFetch } from "@/lib/auth/fetch";
import {
  CUSTOM_REPORT_BASE_TYPES,
  CUSTOM_REPORT_COLUMN_GROUPS,
} from "@/lib/reports/custom-report";

type PayGroup = { id: string; name: string };
type Employee = { id: string; name: string };
type SavedReport = {
  id: string;
  name: string;
  baseReportType: string;
  scope: {
    dateFrom?: string | null;
    dateTo?: string | null;
    payGroupId?: string | null;
    employeeIds?: string[];
  };
  columns: string[];
};

export function CustomReportClient({ locale }: { locale: string }) {
  const t = useTranslations("customReport");
  const [baseType, setBaseType] = useState<(typeof CUSTOM_REPORT_BASE_TYPES)[number]>("PAY_PERIOD");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [payGroupId, setPayGroupId] = useState("");
  const [employeeIds, setEmployeeIds] = useState<string[]>([]);
  const [columns, setColumns] = useState<string[]>(["employeeName", "gross", "net"]);
  const [name, setName] = useState("");
  const [payGroups, setPayGroups] = useState<PayGroup[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [saved, setSaved] = useState<SavedReport[]>([]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/pay-groups")
      .then((r) => (r.ok ? r.json() : { payGroups: [] }))
      .then((data) => setPayGroups(data.payGroups || []))
      .catch(() => setPayGroups([]));
    fetch("/api/employees")
      .then((r) => r.json())
      .then((data) =>
        setEmployees(
          (data.employees || []).map((e: { id: string; name: string }) => ({
            id: e.id,
            name: e.name,
          })),
        ),
      )
      .catch(() => setEmployees([]));
    fetch("/api/reports/custom")
      .then((r) => (r.ok ? r.json() : { reports: [] }))
      .then((data) => setSaved(data.reports || []))
      .catch(() => setSaved([]));
  }, []);

  function toggleColumn(col: string) {
    setColumns((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col],
    );
  }

  function toggleEmployee(id: string) {
    setEmployeeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function scopePayload() {
    return {
      dateFrom: dateFrom ? new Date(dateFrom).toISOString() : null,
      dateTo: dateTo ? new Date(dateTo).toISOString() : null,
      payGroupId: payGroupId || null,
      employeeIds,
    };
  }

  async function runReport(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await apiFetch("/api/reports/custom", {
      method: "POST",
      body: JSON.stringify({
        action: "run",
        baseReportType: baseType,
        scope: scopePayload(),
        columns,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || t("runFailed"));
      return;
    }
    setRows(data.result?.rows || []);
    setMessage(t("runSuccess", { count: (data.result?.rows || []).length }));
  }

  async function saveReport(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await apiFetch("/api/reports/custom", {
      method: "POST",
      body: JSON.stringify({
        action: "save",
        name,
        baseReportType: baseType,
        scope: scopePayload(),
        columns,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || t("saveFailed"));
      return;
    }
    setMessage(t("saved"));
    setSaved((prev) => {
      const next = prev.filter((r) => r.id !== data.report.id);
      return [data.report, ...next];
    });
  }

  function loadSaved(report: SavedReport) {
    setName(report.name);
    setBaseType(report.baseReportType as (typeof CUSTOM_REPORT_BASE_TYPES)[number]);
    setPayGroupId(report.scope?.payGroupId || "");
    setEmployeeIds(report.scope?.employeeIds || []);
    setDateFrom(report.scope?.dateFrom ? report.scope.dateFrom.slice(0, 10) : "");
    setDateTo(report.scope?.dateTo ? report.scope.dateTo.slice(0, 10) : "");
    setColumns(Array.isArray(report.columns) ? report.columns.map(String) : []);
  }

  return (
    <div className="stack">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <Link href="/reports" className="button-link">
            {t("back")}
          </Link>
        }
      />
      {message ? <p className="form-message">{message}</p> : null}

      <section className="card stack">
        <h2>{t("myReports")}</h2>
        {saved.length === 0 ? (
          <p className="muted">{t("noSaved")}</p>
        ) : (
          <ul className="report-coming-list">
            {saved.map((r) => (
              <li key={r.id} className="report-coming-row">
                <div>
                  <strong>{r.name}</strong>
                  <p className="muted">{t(`base.${r.baseReportType}` as "base.PAY_PERIOD")}</p>
                </div>
                <button
                  type="button"
                  className="button-secondary button-compact"
                  onClick={() => loadSaved(r)}
                >
                  {t("load")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form className="card stack" onSubmit={runReport}>
        <h2>{t("step1")}</h2>
        <label>
          {t("baseType")}
          <select
            value={baseType}
            onChange={(e) =>
              setBaseType(e.target.value as (typeof CUSTOM_REPORT_BASE_TYPES)[number])
            }
          >
            {CUSTOM_REPORT_BASE_TYPES.map((key) => (
              <option key={key} value={key}>
                {t(`base.${key}`)}
              </option>
            ))}
          </select>
        </label>

        <h2>{t("step2")}</h2>
        <div className="form-grid form-grid-compact">
          <label>
            {t("dateFrom")}
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </label>
          <label>
            {t("dateTo")}
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </label>
          <label>
            {t("payGroup")}
            <select value={payGroupId} onChange={(e) => setPayGroupId(e.target.value)}>
              <option value="">{t("allPayGroups")}</option>
              {payGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset className="stack">
          <legend className="muted">{t("employees")}</legend>
          <div className="checkbox-grid">
            {employees.map((emp) => (
              <label key={emp.id} className="checkbox-label">
                <input
                  type="checkbox"
                  checked={employeeIds.includes(emp.id)}
                  onChange={() => toggleEmployee(emp.id)}
                />
                <span>{emp.name}</span>
              </label>
            ))}
          </div>
          <p className="field-hint">{t("employeesHint")}</p>
        </fieldset>

        <h2>{t("step3")}</h2>
        {(Object.keys(CUSTOM_REPORT_COLUMN_GROUPS) as Array<
          keyof typeof CUSTOM_REPORT_COLUMN_GROUPS
        >).map((group) => (
          <fieldset key={group} className="stack">
            <legend>{t(`groups.${group}`)}</legend>
            <div className="checkbox-grid">
              {CUSTOM_REPORT_COLUMN_GROUPS[group].map((col) => (
                <label key={col} className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={columns.includes(col)}
                    onChange={() => toggleColumn(col)}
                  />
                  <span>{t(`columns.${col}`)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        <div className="wizard-actions">
          <button type="submit" className="button-primary" disabled={busy || !columns.length}>
            {t("run")}
          </button>
        </div>
      </form>

      <form className="card stack" onSubmit={saveReport}>
        <h2>{t("step4")}</h2>
        <label>
          {t("reportName")}
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <button type="submit" className="button-secondary" disabled={busy || !name.trim()}>
          {t("save")}
        </button>
      </form>

      {rows.length ? (
        <section className="card stack">
          <h2>{t("results")}</h2>
          <p className="field-hint">{t("estimateNote")}</p>
          <div className="table-wrap">
            <table className="data-table data-table-compact">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col}>{t(`columns.${col}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={idx}>
                    {columns.map((col) => (
                      <td key={col}>
                        {typeof row[col] === "number"
                          ? new Intl.NumberFormat(locale, {
                              maximumFractionDigits: 2,
                            }).format(row[col] as number)
                          : String(row[col] ?? "—")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
