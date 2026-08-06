"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";

type HistoryRun = {
  id: string;
  payrollNumber?: string | null;
  status: string;
  totalGross: number | null;
  locked?: boolean;
  payPeriod: { label: string };
  canReopen?: boolean;
};

export function PayrollCompleteClient({ locale }: { locale: string }) {
  const t = useTranslations("payrollComplete");
  const tOptions = useTranslations("options");
  const [runs, setRuns] = useState<HistoryRun[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    fetch("/api/payroll/history")
      .then((r) => r.json())
      .then((data) => setRuns(data.runs || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const currency = (n: number | null) =>
    n == null
      ? "—"
      : new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);

  function statusLabel(code: string) {
    try {
      return tOptions(`payRunStatus.${code}`);
    } catch {
      return code;
    }
  }

  return (
    <section className="stack">
      <div className="page-header">
        <div>
          <h1>{t("title")}</h1>
          <p className="muted">{t("submittedNote")}</p>
        </div>
        <Link href="/payroll" className="button-link">
          {t("backToPayroll")}
        </Link>
      </div>

      <section className="card stack">
        <h2>{t("historyTitle")}</h2>
        {loading ? (
          <p className="muted">{t("loading")}</p>
        ) : runs.length === 0 ? (
          <p className="muted">{t("noHistory")}</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("colPayrollNumber")}</th>
                  <th>{t("colPeriod")}</th>
                  <th>{t("colStatus")}</th>
                  <th>{t("colGross")}</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td>{run.payrollNumber || "—"}</td>
                    <td>{run.payPeriod.label}</td>
                    <td>{statusLabel(run.status)}</td>
                    <td>{currency(run.totalGross)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted">{t("actionsComingNote")}</p>
      </section>
    </section>
  );
}
