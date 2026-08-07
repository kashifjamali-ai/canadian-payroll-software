"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge } from "@/components/shell/status-badge";
import { auditActionLabel } from "@/lib/audit-labels";

const REPORT_GROUPS = [
  {
    key: "payroll" as const,
    reports: [
      { key: "payrollRegister", available: true },
      { key: "employeeEarnings", available: false },
      { key: "vacationReport", available: false },
      { key: "payrollJournal", available: false },
    ],
  },
  {
    key: "compliance" as const,
    reports: [
      { key: "t4History", available: false },
      { key: "roeHistory", available: false },
      { key: "pd7a", available: true },
    ],
  },
  {
    key: "administration" as const,
    reports: [{ key: "auditLog", available: true }],
  },
] as const;

type AuditLog = {
  id: string;
  action: string;
  entityType: string | null;
  createdAt: string;
};

type RegisterReport = {
  period: { label: string; startDate: string; endDate: string; payDate: string };
  rows: Array<{
    name: string;
    employeeNumber: string;
    gross: number;
    cpp: number;
    ei: number;
    tax: number;
    deductions: number;
    net: number;
  }>;
  totals: {
    gross: number;
    cpp: number;
    ei: number;
    tax: number;
    deductions: number;
    net: number;
  };
  estimateOnly?: boolean;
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
  estimateOnly?: boolean;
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

export function ReportsClient({ locale }: { locale: string }) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  const tOptions = useTranslations("options");
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [register, setRegister] = useState<RegisterReport | null>(null);
  const [remittance, setRemittance] = useState<RemittanceSummary | null>(null);
  const [registerEmpty, setRegisterEmpty] = useState(false);
  const [remittanceEmpty, setRemittanceEmpty] = useState(false);

  useEffect(() => {
    fetch("/api/audit/recent")
      .then((r) => (r.ok ? r.json() : { logs: [] }))
      .then((data) => setAuditLogs(data.logs || []))
      .catch(() => {});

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

      {REPORT_GROUPS.map((group) => (
        <section key={group.key} className="stack">
          <div className="page-header" style={{ marginBottom: 0 }}>
            <h2>{t(`groups.${group.key}.title`)}</h2>
            <p className="muted">{t(`groups.${group.key}.description`)}</p>
          </div>
          <div className="report-grid">
            {group.reports.map(({ key, available }) => (
              <article key={key} className="report-card card stack">
                <div className="page-header" style={{ marginBottom: 0 }}>
                  <h3>{t(`categories.${key}.title`)}</h3>
                  <StatusBadge
                    label={available ? t("available") : tCommon("comingSprint3")}
                    tone={available ? "ok" : "neutral"}
                  />
                </div>
                <p className="muted">{t(`categories.${key}.description`)}</p>

                {key === "payrollRegister" && available ? (
                  register ? (
                    <div className="stack">
                      <div className="inline-actions">
                        <StatusBadge label={t("readOnlyEstimate")} tone="warn" />
                      </div>
                      <p className="banner-warn" role="note">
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
                      <p className="field-hint">{t("estimateNote")}</p>
                    </div>
                  ) : (
                    <EmptyState
                      title={t("emptyTitle")}
                      description={registerEmpty ? t("noRunsYet") : t("emptyBody")}
                    />
                  )
                ) : null}

                {key === "pd7a" && available ? (
                  remittance ? (
                    <div className="stack">
                      <div className="inline-actions">
                        <StatusBadge label={t("readOnlyEstimate")} tone="warn" />
                      </div>
                      <p className="banner-warn" role="note">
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
                      <ul className="muted" style={{ margin: 0, paddingLeft: "1.1rem" }}>
                        <li>
                          {t("cppEstLabel")}:{" "}
                          {money(
                            remittance.amounts.employeeCpp + remittance.amounts.employerCpp,
                            locale,
                          )}
                        </li>
                        <li>
                          {t("eiEstLabel")}:{" "}
                          {money(
                            remittance.amounts.employeeEi + remittance.amounts.employerEi,
                            locale,
                          )}
                        </li>
                        <li>
                          {t("taxEstLabel")}: {money(remittance.amounts.incomeTax, locale)}
                        </li>
                      </ul>
                      <p className="field-hint">{t("estimateNote")}</p>
                    </div>
                  ) : (
                    <EmptyState
                      title={t("emptyTitle")}
                      description={remittanceEmpty ? t("noRunsYet") : t("emptyBody")}
                    />
                  )
                ) : null}

                {key === "auditLog" && auditLogs.length > 0 ? (
                  <ul className="timeline report-audit-preview">
                    {auditLogs.slice(0, 5).map((log) => (
                      <li key={log.id} className="timeline-item">
                        <span className="timeline-dot" aria-hidden />
                        <div>
                          <strong>
                            {auditActionLabel(
                              log.action,
                              (log as { metadata?: { step?: number } | null }).metadata,
                            )}
                          </strong>
                          <p className="timeline-meta muted">
                            {new Date(log.createdAt).toLocaleDateString(locale)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {!available ? (
                  <EmptyState
                    title={tCommon("comingSprint3")}
                    description={t("unavailableBody")}
                  />
                ) : null}

                {available && key !== "payrollRegister" && key !== "pd7a" && key !== "auditLog" ? (
                  <EmptyState title={t("emptyTitle")} description={t("emptyBody")} />
                ) : null}

                {available ? (
                  <p className="muted report-export-note">{t("exportComingSoon")}</p>
                ) : (
                  <button
                    type="button"
                    className="button-primary"
                    disabled
                    title={tCommon("comingSprint3")}
                  >
                    {tCommon("comingSprint3")}
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>
      ))}

      <p className="muted">
        <Link href="/payroll" className="button-link">
          {t("goToPayroll")}
        </Link>
      </p>
    </div>
  );
}
