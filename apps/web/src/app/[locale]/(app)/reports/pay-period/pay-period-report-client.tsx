"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shell/page-header";

type RegisterReport = {
  period: { label: string; payDate: string };
  rows: Array<{
    name: string;
    employeeNumber: string;
    gross: number;
    cpp: number;
    ei: number;
    tax: number;
    net: number;
  }>;
  totals: { net: number };
};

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

export function PayPeriodReportClient({ locale }: { locale: string }) {
  const t = useTranslations("reports");
  const [register, setRegister] = useState<RegisterReport | null>(null);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    fetch("/api/reports/payroll-register")
      .then((r) => r.json())
      .then((data) => {
        if (data.report) setRegister(data.report);
        else setEmpty(true);
      })
      .catch(() => setEmpty(true));
  }, []);

  return (
    <div className="stack">
      <PageHeader
        title={t("taxonomy.payPeriod.title")}
        subtitle={t("taxonomy.payPeriod.description")}
        actions={
          <Link href="/reports" className="button-secondary">
            {t("backToReports")}
          </Link>
        }
      />

      <section className="card stack">
        {register ? (
          <div className="stack">
            <p className="field-hint" role="note">
              {t("estimateBanner")}
            </p>
            <p className="muted">
              {register.period.label} · {formatDate(register.period.payDate, locale)}
            </p>
            <div className="table-wrap">
              <table className="data-table data-table-compact">
                <thead>
                  <tr>
                    <th>{t("colEmployee")}</th>
                    <th>{t("colGrossEst")}</th>
                    <th>{t("colCppEst")}</th>
                    <th>{t("colEiEst")}</th>
                    <th>{t("colTaxEst")}</th>
                    <th>{t("colNetEst")}</th>
                  </tr>
                </thead>
                <tbody>
                  {register.rows.map((row) => (
                    <tr key={row.employeeNumber}>
                      <td>{row.name}</td>
                      <td>{money(row.gross, locale)}</td>
                      <td>{money(row.cpp, locale)}</td>
                      <td>{money(row.ei, locale)}</td>
                      <td>{money(row.tax, locale)}</td>
                      <td>{money(row.net, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              <strong>
                {t("colNetEst")}: {money(register.totals.net, locale)}
              </strong>
            </p>
          </div>
        ) : (
          <EmptyState
            title={t("emptyTitle")}
            description={empty ? t("noRunsYet") : t("emptyBody")}
          />
        )}
      </section>
    </div>
  );
}
