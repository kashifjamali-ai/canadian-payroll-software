"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";

type HistoryItem = {
  employeeId: string;
  name: string;
  payType: string;
  hourlyRate: number;
  salaryAmount: number;
  perMileRate: number | null;
  pieceRate: number;
  commissionRate: number | null;
  regularHours: number;
  miles: number;
  pieceUnits: number;
  salaryPeriodAmount: number | null;
  commissionAmount: number;
  grossPreview: number | null;
};

type HistoryRun = {
  id: string;
  payrollNumber?: string | null;
  status: string;
  totalGross: number | null;
  readOnly?: boolean;
  canVoid?: boolean;
  voidReason?: string | null;
  payPeriod: {
    label: string;
    startDate: string;
    endDate: string;
    payDate: string;
  };
};

function money(n: number | null | undefined, locale: string) {
  if (n == null) return "—";
  return new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);
}

function formatDate(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function displayRate(row: HistoryItem, locale: string) {
  if (row.payType === "COMMISSION") {
    const n = Number(row.commissionRate || 0);
    if (n <= 0) return "—";
    const pct = n > 1 ? n : Math.round(n * 10000) / 100;
    return `${pct}%`;
  }
  const value =
    row.payType === "SALARY"
      ? row.salaryAmount || 0
      : row.payType === "PER_MILE"
        ? row.perMileRate || 0
        : row.payType === "PIECEWORK"
          ? row.pieceRate || 0
          : row.hourlyRate || 0;
  return money(value, locale);
}

function primaryValue(row: HistoryItem) {
  if (row.payType === "SALARY") return row.salaryPeriodAmount ?? 0;
  if (row.payType === "PER_MILE") return row.miles;
  if (row.payType === "PIECEWORK") return row.pieceUnits;
  if (row.payType === "COMMISSION") return row.commissionAmount;
  return row.regularHours;
}

export function PayrollHistoryDetailClient({
  locale,
  payRunId,
}: {
  locale: string;
  payRunId: string;
}) {
  const t = useTranslations("payrollComplete");
  const tOptions = useTranslations("options");
  const [run, setRun] = useState<HistoryRun | null>(null);
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/payroll/history/${payRunId}`)
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          setError(data.error || t("detailNotFound"));
          setRun(null);
          setItems([]);
          return;
        }
        setRun(data.run || null);
        setItems(data.items || []);
      })
      .catch(() => setError(t("detailNotFound")))
      .finally(() => setLoading(false));
  }, [payRunId, t]);

  function statusLabel(code: string) {
    try {
      return tOptions(`payRunStatus.${code}`);
    } catch {
      return code;
    }
  }

  function payTypeLabel(code: string) {
    try {
      return tOptions(`payType.${code}`);
    } catch {
      return code;
    }
  }

  const number = run?.payrollNumber || payRunId.slice(0, 8);

  return (
    <section className="stack">
      <div className="page-header">
        <div>
          <h1>{t("detailTitle", { number })}</h1>
          <p className="muted">{t("detailSubtitle")}</p>
        </div>
        <Link href="/payroll/complete" className="button-secondary">
          {t("detailBack")}
        </Link>
      </div>

      {loading ? <p className="muted">{t("detailLoading")}</p> : null}
      {error ? <p className="form-message">{error}</p> : null}

      {!loading && run ? (
        <section className="card stack">
          <p className="banner-info" role="status">
            {t("detailReadOnly")}
          </p>
          <div className="payroll-summary-inline">
            <span>
              <span className="muted">{t("colPeriod")}</span>{" "}
              <strong>{run.payPeriod.label}</strong>
            </span>
            <span className="payroll-summary-sep" aria-hidden>
              ·
            </span>
            <span>
              <span className="muted">{t("colStatus")}</span>{" "}
              <strong>{statusLabel(run.status)}</strong>
            </span>
            <span className="payroll-summary-sep" aria-hidden>
              ·
            </span>
            <span>
              <span className="muted">{t("colGross")}</span>{" "}
              <strong>{money(run.totalGross, locale)}</strong>
            </span>
          </div>
          <p className="muted">
            {formatDate(run.payPeriod.startDate, locale)} –{" "}
            {formatDate(run.payPeriod.endDate, locale)} · pay{" "}
            {formatDate(run.payPeriod.payDate, locale)}
          </p>
          {run.voidReason ? (
            <p className="muted">{t("voidReasonLabel", { reason: run.voidReason })}</p>
          ) : null}

          {items.length === 0 ? (
            <p className="muted">{t("noEmployees")}</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t("colEmployee")}</th>
                    <th>{t("colPayType")}</th>
                    <th>{t("colRate")}</th>
                    <th>{t("colPrimary")}</th>
                    <th>{t("colGrossDetail")}</th>
                    <th>{t("colPayStub")}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.employeeId}>
                      <td>{row.name}</td>
                      <td>{payTypeLabel(row.payType)}</td>
                      <td className="tabular">{displayRate(row, locale)}</td>
                      <td className="tabular">
                        {row.payType === "SALARY" || row.payType === "COMMISSION"
                          ? money(primaryValue(row), locale)
                          : primaryValue(row)}
                      </td>
                      <td className="tabular">{money(row.grossPreview, locale)}</td>
                      <td>
                        <Link
                          href={`/payroll/history/${payRunId}/stubs/${row.employeeId}`}
                          className="button-secondary button-compact"
                        >
                          {t("viewPayStub")}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
    </section>
  );
}
