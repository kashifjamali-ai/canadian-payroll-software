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

type ReportKey =
  | "payPeriod"
  | "summaryByDate"
  | "detailByDate"
  | "detailByEmployee"
  | "pd7a"
  | "vacation"
  | "custom"
  | "t4History"
  | "t4aHistory"
  | "auditLog";

const TAXONOMY: Array<{
  key: ReportKey;
  live?: "register" | "pd7a";
  href?: string;
  comingSoon?: boolean;
  contractorFirst?: boolean;
}> = [
  { key: "payPeriod", live: "register" },
  { key: "summaryByDate", href: "/reports/custom?base=SUMMARY_BY_DATE" },
  { key: "detailByDate", href: "/reports/custom?base=DETAIL_BY_DATE" },
  { key: "detailByEmployee", href: "/reports/custom?base=DETAIL_BY_EMPLOYEE" },
  { key: "pd7a", live: "pd7a" },
  { key: "vacation", comingSoon: true },
  { key: "custom", href: "/reports/custom" },
  { key: "t4History", comingSoon: true },
  { key: "t4aHistory", href: "/contractors", contractorFirst: true },
  { key: "auditLog", href: "/company-settings?tab=auditLog" },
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

export function ReportsClient({ locale }: { locale: string }) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  const tOptions = useTranslations("options");
  const [selected, setSelected] = useState<ReportKey | null>(null);
  const [register, setRegister] = useState<RegisterReport | null>(null);
  const [remittance, setRemittance] = useState<RemittanceSummary | null>(null);
  const [registerEmpty, setRegisterEmpty] = useState(false);
  const [remittanceEmpty, setRemittanceEmpty] = useState(false);

  useEffect(() => {
    if (selected !== "payPeriod" || register) return;
    fetch("/api/reports/payroll-register")
      .then((r) => r.json())
      .then((data) => {
        if (data.report) setRegister(data.report);
        else setRegisterEmpty(true);
      })
      .catch(() => setRegisterEmpty(true));
  }, [selected, register]);

  useEffect(() => {
    if (selected !== "pd7a" || remittance) return;
    fetch("/api/reports/remittance-summary")
      .then((r) => r.json())
      .then((data) => {
        if (data.summary) setRemittance(data.summary);
        else setRemittanceEmpty(true);
      })
      .catch(() => setRemittanceEmpty(true));
  }, [selected, remittance]);

  const selectedItem = TAXONOMY.find((item) => item.key === selected) || null;

  function titleFor(key: ReportKey) {
    if (key === "auditLog") return t("categories.auditLog.title");
    return t(`taxonomy.${key}.title`);
  }

  function descriptionFor(key: ReportKey) {
    if (key === "auditLog") return t("auditLogLinkHelp");
    return t(`taxonomy.${key}.description`);
  }

  function badgeFor(item: (typeof TAXONOMY)[number]) {
    if (item.live) return <StatusBadge label={t("available")} tone="ok" />;
    if (item.comingSoon) return <StatusBadge label={tCommon("comingSprint3")} tone="neutral" />;
    if (item.contractorFirst) return <StatusBadge label={t("contractorPrerequisite")} tone="info" />;
    return <StatusBadge label={t("available")} tone="ok" />;
  }

  return (
    <div className="stack">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <section className="card stack">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h2>{t("taxonomyTitle")}</h2>
            <p className="muted">{t("taxonomyHelp")}</p>
          </div>
        </div>
        <ul className="report-index-list">
          {TAXONOMY.map((item) => {
            const isActive = selected === item.key;
            return (
              <li key={item.key}>
                <button
                  type="button"
                  className="report-index-row"
                  data-active={isActive ? "true" : "false"}
                  onClick={() => setSelected(isActive ? null : item.key)}
                >
                  <span className="report-index-copy">
                    <strong>{titleFor(item.key)}</strong>
                    <span className="muted">{descriptionFor(item.key)}</span>
                  </span>
                  {badgeFor(item)}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {selectedItem ? (
        <section className="card stack" aria-live="polite">
          <div className="page-header" style={{ marginBottom: 0 }}>
            <div>
              <h2>{titleFor(selectedItem.key)}</h2>
              <p className="muted">{descriptionFor(selectedItem.key)}</p>
            </div>
            <button type="button" className="button-link" onClick={() => setSelected(null)}>
              {t("closeReport")}
            </button>
          </div>

          {selectedItem.live === "register" ? (
            register ? (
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
            )
          ) : null}

          {selectedItem.live === "pd7a" ? (
            remittance ? (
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
            )
          ) : null}

          {!selectedItem.live && selectedItem.comingSoon ? (
            <EmptyState
              title={tCommon("comingSprint3")}
              description={descriptionFor(selectedItem.key)}
            />
          ) : null}

          {!selectedItem.live && selectedItem.href ? (
            <div className="quick-actions">
              <Link href={selectedItem.href} className="button-primary">
                {selectedItem.contractorFirst ? t("openContractors") : t("openReport")}
              </Link>
              {selectedItem.key === "auditLog" ? (
                <p className="muted">{t("auditLogLinkHelp")}</p>
              ) : null}
              {selectedItem.contractorFirst ? (
                <p className="muted">{t("t4aContractorFirst")}</p>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : (
        <p className="muted">{t("pickReportHint")}</p>
      )}

      <p className="muted">
        <Link href="/payroll" className="button-link">
          {t("goToPayroll")}
        </Link>
      </p>
    </div>
  );
}
