"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { ActivityTimeline } from "@/components/activity-timeline";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge, toneForPayRunStatus } from "@/components/shell/status-badge";

type DashboardData = {
  employeeCount: number;
  upcomingPayroll: { label: string; payDate: string; status: string | null } | null;
  payrollsThisYear: number;
  totalPayrollThisMonth: number;
  craRemittanceDue: string | null;
  outstandingTasks: { id: string; label: string; href: string }[];
  pendingInvitationCount: number;
  payrollStatus: string | null;
  payrollDomainStatus: string | null;
  currentPayRunLocked: boolean;
  nextPayDate: string | null;
  recentPayrollRuns: {
    id: string;
    label: string;
    status: string;
    totalGross?: number | null;
    totalNet?: number | null;
    paidAt?: string | null;
  }[];
  recentEmployeeChanges: {
    id: string;
    summary: string;
    createdAt: string;
  }[];
};

function nextPayrollAction(domainStatus: string | null, locked: boolean) {
  if (!domainStatus) return { href: "/payroll/enter", labelKey: "startPayroll" as const };
  if (domainStatus === "REVIEW") return { href: "/payroll/review", labelKey: "reviewPayroll" as const };
  if (locked || domainStatus === "COMPLETED" || domainStatus === "VOIDED" || domainStatus === "REVERSED") {
    return { href: "/payroll/complete", labelKey: "viewFinalized" as const };
  }
  if (domainStatus === "DRAFT" || domainStatus === "ENTER_PAY") {
    return { href: "/payroll/enter", labelKey: "continuePayroll" as const };
  }
  return { href: "/payroll", labelKey: "startPayroll" as const };
}

function formatDate(iso: string | null, locale: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatMoney(n: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);
}

export function EmployerDashboardClient({ locale }: { locale: string }) {
  const t = useTranslations("dashboard");
  const tNav = useTranslations("nav");
  const tWorkflow = useTranslations("payrollWorkflow");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((json) => setData(json))
      .finally(() => setLoading(false));
  }, []);

  const domainStatus = data?.payrollDomainStatus ?? null;
  const statusLabel = domainStatus ? t(`status.${domainStatus}` as "status.DRAFT") : t("statusNone");
  const action = nextPayrollAction(domainStatus, Boolean(data?.currentPayRunLocked));

  return (
    <div className="stack">
      <PageHeader title={t("welcome")} />

      <section className="card stack" aria-label={t("currentPayrollStatus")}>
        <div className="page-header">
          <div>
            <h2>{t("currentPayrollStatus")}</h2>
            <p className="muted" style={{ margin: "0.2rem 0 0" }}>
              {loading ? "…" : (data?.upcomingPayroll?.label ?? t("statusNone"))}
              {" · "}
              {t("nextPayrollDate")}: {loading ? "…" : formatDate(data?.nextPayDate ?? null, locale)}
            </p>
          </div>
          {!loading && domainStatus ? (
            <StatusBadge label={statusLabel} tone={toneForPayRunStatus(domainStatus)} />
          ) : null}
        </div>
        <div className="quick-actions">
          <Link href={action.href} className="button-primary">
            {tWorkflow(action.labelKey)}
          </Link>
        </div>
      </section>

      <section className="card stack">
        <div className="dashboard-widgets">
          <div className="dashboard-widget">
            <span className="muted">{t("activeEmployees")}</span>
            <strong>{loading ? "…" : (data?.employeeCount ?? 0)}</strong>
          </div>
          <div className="dashboard-widget">
            <span className="muted">{t("payrollsThisYear")}</span>
            <strong>{loading ? "…" : (data?.payrollsThisYear ?? 0)}</strong>
          </div>
          <div className="dashboard-widget">
            <span className="muted">{t("totalPayrollThisMonth")}</span>
            <strong>
              {loading ? "…" : formatMoney(data?.totalPayrollThisMonth ?? 0, locale)}
            </strong>
          </div>
          <div className="dashboard-widget">
            <span className="muted">{t("craRemittanceDue")}</span>
            <strong>{loading ? "…" : formatDate(data?.craRemittanceDue ?? null, locale)}</strong>
          </div>
        </div>
      </section>

      {!loading && data?.outstandingTasks && data.outstandingTasks.length > 0 ? (
        <section className="card stack">
          <h2>{t("outstandingTasks")}</h2>
          <ul className="task-list">
            {data.outstandingTasks.map((task) => (
              <li key={task.id}>
                <Link href={task.href} className="badge warn">
                  {task.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card stack">
        <h2>{t("quickActions")}</h2>
        <div className="quick-actions">
          <Link href="/employees/new" className="button-primary">
            {t("addEmployee")}
          </Link>
          <Link href="/payroll" className="button-secondary">
            {t("runPayroll")}
          </Link>
          <Link href="/company-settings" className="button-link">
            {tNav("settings")}
          </Link>
        </div>
      </section>

      <section className="card stack">
        <h2>{t("recentPayrollRuns")}</h2>
        {loading || !data?.recentPayrollRuns?.length ? (
          <p className="muted">{t("noRecentPayroll")}</p>
        ) : (
          <ul className="timeline">
            {data.recentPayrollRuns.map((run) => (
              <li key={run.id} className="timeline-item">
                <span className="timeline-dot" aria-hidden />
                <div>
                  <strong>{run.label}</strong>
                  <p className="timeline-meta muted">
                    {t(`status.${run.status}` as "status.DRAFT")}
                    {run.totalGross != null
                      ? ` · ${formatMoney(run.totalGross, locale)}`
                      : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card stack">
        <h2>{t("recentEmployeeChanges")}</h2>
        {loading || !data?.recentEmployeeChanges?.length ? (
          <p className="muted">{t("noEmployeeChanges")}</p>
        ) : (
          <ul className="timeline">
            {data.recentEmployeeChanges.map((event) => (
              <li key={event.id} className="timeline-item">
                <span className="timeline-dot" aria-hidden />
                <div>
                  <strong>{event.summary}</strong>
                  <p className="timeline-meta muted">{formatDate(event.createdAt, locale)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card stack">
        <h2>{t("recentActivity")}</h2>
        <ActivityTimeline limit={8} />
      </section>
    </div>
  );
}
