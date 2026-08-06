"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge } from "@/components/shell/status-badge";

const REPORT_GROUPS = [
  {
    key: "payroll" as const,
    reports: [
      { key: "payrollRegister", available: false },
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
      { key: "pd7a", available: false },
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

export function ReportsClient({ locale }: { locale: string }) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    fetch("/api/audit/recent")
      .then((r) => (r.ok ? r.json() : { logs: [] }))
      .then((data) => setAuditLogs(data.logs || []))
      .catch(() => {});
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
                {key === "auditLog" && auditLogs.length > 0 ? (
                  <ul className="timeline report-audit-preview">
                    {auditLogs.slice(0, 5).map((log) => (
                      <li key={log.id} className="timeline-item">
                        <span className="timeline-dot" aria-hidden />
                        <div>
                          <strong>{log.action}</strong>
                          <p className="timeline-meta muted">
                            {new Date(log.createdAt).toLocaleDateString(locale)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : available ? (
                  <EmptyState title={t("emptyTitle")} description={t("emptyBody")} />
                ) : (
                  <EmptyState
                    title={tCommon("comingSprint3")}
                    description={t("unavailableBody")}
                  />
                )}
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
