"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge } from "@/components/shell/status-badge";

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

type RemittanceSummary = {
  period: { label: string; payDate: string };
  remitterType: string;
  remitterRuleKey: string;
  dueDate: string;
  amounts: {
    employeeCpp: number;
    employerCpp: number;
    employeeEi: number;
    employerEi: number;
    incomeTax: number;
    totalRemittance: number;
  };
};

const TAXONOMY = [
  {
    key: "payPeriod" as const,
    live: "register" as const,
    href: null,
  },
  {
    key: "summaryByDate" as const,
    live: null,
    href: "/reports/custom?base=SUMMARY_BY_DATE",
  },
  {
    key: "detailByDate" as const,
    live: null,
    href: "/reports/custom?base=DETAIL_BY_DATE",
  },
  {
    key: "detailByEmployee" as const,
    live: null,
    href: "/reports/custom?base=DETAIL_BY_EMPLOYEE",
  },
  {
    key: "pd7a" as const,
    live: "pd7a" as const,
    href: null,
  },
  {
    key: "vacation" as const,
    live: null,
    href: null,
    comingSoon: true,
  },
  {
    key: "custom" as const,
    live: null,
    href: "/reports/custom",
  },
  {
    key: "t4History" as const,
    live: null,
    href: null,
    comingSoon: true,
  },
  {
    key: "t4aHistory" as const,
    live: null,
    href: "/contractors",
    contractorFirst: true,
  },
] as const;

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

export function ReportsClient({ locale }: { locale: string }) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  const tOptions = useTranslations("options");
  const [register, setRegister] = useState<RegisterReport | null>(null);
  const [remittance, setRemittance] = useState<RemittanceSummary | null>(null);
  const [registerEmpty, setRegisterEmpty] = useState(false);
  const [remittanceEmpty, setRemittanceEmpty] = useState(false);

  useEffect(() => {
    fetch("/api/reports/payroll-register")
      .then((r) => r.json())
      .then((data) => {
        if (data.report) setRegister(data.report);
        else setRegisterEmpty(true);
      })
      .catch(() => setRegisterEmpty(true));

    fetch("/api/reports/remittance-summary")
      .then((r) => r.json())
      .then((data) => {
        if (data.summary) setRemittance(data.summary);
        else setRemittanceEmpty(true);
      })
      .catch(() => setRemittanceEmpty(true));
  }, []);

  return (
    <div className="stack">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <section className="stack">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <h2>{t("taxonomyTitle")}</h2>
          <p className="muted">{t("taxonomyHelp")}</p>
        </div>

        {TAXONOMY.map((item) => {
          if (item.live === "register") {
            return (
              <article key={item.key} className="report-card report-card-wide card stack">
                <div className="page-header" style={{ marginBottom: 0 }}>
                  <h3>{t(`taxonomy.${item.key}.title`)}</h3>
                  <StatusBadge label={t("available")} tone="ok" />
                </div>
                <p className="muted">{t(`taxonomy.${item.key}.description`)}</p>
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
                    description={registerEmpty ? t("noRunsYet") : t("emptyBody")}
                  />
                )}
              </article>
            );
          }

          if (item.live === "pd7a") {
            return (
              <article key={item.key} className="report-card report-card-wide card stack">
                <div className="page-header" style={{ marginBottom: 0 }}>
                  <h3>{t(`taxonomy.${item.key}.title`)}</h3>
                  <StatusBadge label={t("available")} tone="ok" />
                </div>
                <p className="muted">{t(`taxonomy.${item.key}.description`)}</p>
                {remittance ? (
                  <div className="stack">
                    <p className="field-hint" role="note">
                      {t("estimateBanner")}
                    </p>
                    <p className="muted">
                      {remittance.period.label} · {formatDate(remittance.period.payDate, locale)}
                    </p>
                    <dl className="onboarding-review">
                      <div>
                        <dt>{t("remitterType")}</dt>
                        <dd>{remittance.remitterType}</dd>
                      </div>
                      <div>
                        <dt>{t("dueDateEst")}</dt>
                        <dd>{formatDate(remittance.dueDate, locale)}</dd>
                      </div>
                      <div>
                        <dt>{t("rule")}</dt>
                        <dd>{tOptions(remittance.remitterRuleKey as "remitterRegularHint")}</dd>
                      </div>
                      <div>
                        <dt>{t("totalRemittanceEst")}</dt>
                        <dd>{money(remittance.amounts.totalRemittance, locale)}</dd>
                      </div>
                    </dl>
                  </div>
                ) : (
                  <EmptyState
                    title={t("emptyTitle")}
                    description={remittanceEmpty ? t("noRunsYet") : t("emptyBody")}
                  />
                )}
              </article>
            );
          }

          return null;
        })}
      </section>

      <section className="stack">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <h2>{t("catalogTitle")}</h2>
          <p className="muted">{t("catalogHelp")}</p>
        </div>
        <ul className="report-coming-list card">
          {TAXONOMY.filter((item) => !item.live).map((item) => (
            <li key={item.key} className="report-coming-row">
              <div>
                <strong>{t(`taxonomy.${item.key}.title`)}</strong>
                <p className="muted">{t(`taxonomy.${item.key}.description`)}</p>
              </div>
              {"comingSoon" in item && item.comingSoon ? (
                <StatusBadge label={tCommon("comingSprint3")} tone="neutral" />
              ) : item.href ? (
                <Link href={item.href} className="button-secondary button-compact">
                  {"contractorFirst" in item && item.contractorFirst
                    ? t("openContractors")
                    : t("openReport")}
                </Link>
              ) : (
                <StatusBadge label={tCommon("comingSprint3")} tone="neutral" />
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="stack">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <h2>{t("groups.administration.title")}</h2>
          <p className="muted">{t("groups.administration.description")}</p>
        </div>
        <article className="report-coming-list card">
          <div className="report-coming-row">
            <div>
              <strong>{t("categories.auditLog.title")}</strong>
              <p className="muted">{t("auditLogLinkHelp")}</p>
            </div>
            <Link href="/company-settings?tab=auditLog" className="button-secondary button-compact">
              {t("openCompanyAuditLog")}
            </Link>
          </div>
        </article>
      </section>

      <p className="muted">
        <Link href="/payroll" className="button-link">
          {t("goToPayroll")}
        </Link>
      </p>
    </div>
  );
}
