"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge, toneForPayRunStatus } from "@/components/shell/status-badge";
import { apiFetch } from "@/lib/auth/fetch";

type DashboardData = {
  employeeCount: number;
  upcomingPayroll: { label: string; payDate: string; status: string | null } | null;
  payrollsThisYear: number;
  totalPayrollThisMonth: number;
  /** @deprecated due-date ISO — dashboard displays craRemittanceAmount. */
  craRemittanceDue: string | null;
  /** Remittance estimate (CAD) when PD7A has data; null → show "—". */
  craRemittanceAmount: number | null;
  /** Pay run that backs the remittance estimate (for PD7A period filter). */
  craRemittancePayRunId: string | null;
  autoRunEnabled?: boolean;
  autoRunDaysBefore?: number;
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
};

function nextPayrollAction(domainStatus: string | null, locked: boolean) {
  if (!domainStatus) return { href: "/payroll?step=1", labelKey: "startPayroll" as const };
  if (domainStatus === "REVIEW") return { href: "/payroll?step=4", labelKey: "reviewPayroll" as const };
  if (locked || domainStatus === "COMPLETED" || domainStatus === "VOIDED" || domainStatus === "REVERSED") {
    return { href: "/payroll/complete", labelKey: "viewFinalized" as const };
  }
  // Always resume at Who’s paid so pay group + employees are confirmed first.
  if (domainStatus === "DRAFT" || domainStatus === "ENTER_PAY") {
    return { href: "/payroll?step=1", labelKey: "continuePayroll" as const };
  }
  return { href: "/payroll?step=1", labelKey: "startPayroll" as const };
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
  const [autoBusy, setAutoBusy] = useState(false);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((json) => setData(json))
      .finally(() => setLoading(false));
  }, []);

  async function toggleAutoRun(enabled: boolean) {
    setAutoBusy(true);
    const res = await apiFetch("/api/companies/current", {
      method: "PATCH",
      body: JSON.stringify({ payrollFoundation: { autoRunEnabled: enabled } }),
    });
    setAutoBusy(false);
    if (res.ok) {
      setData((prev) => (prev ? { ...prev, autoRunEnabled: enabled } : prev));
    }
  }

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

      <section className="dashboard-stats" aria-label={t("welcome")}>
        <div className="dashboard-stat">
          <span className="muted">{t("activeEmployees")}</span>
          <strong>{loading ? "…" : (data?.employeeCount ?? 0)}</strong>
        </div>
        <div className="dashboard-stat">
          <span className="muted">{t("payrollsThisYear")}</span>
          <strong>{loading ? "…" : (data?.payrollsThisYear ?? 0)}</strong>
        </div>
        <div className="dashboard-stat">
          <span className="muted">{t("totalPayrollThisMonth")}</span>
          <strong>
            {loading ? "…" : formatMoney(data?.totalPayrollThisMonth ?? 0, locale)}
          </strong>
        </div>
        <div className="dashboard-stat">
          <span className="muted">{t("craRemittanceDue")}</span>
          {loading ? (
            <strong>…</strong>
          ) : data?.craRemittanceAmount != null && data.craRemittancePayRunId ? (
            <Link
              href={`/reports/pd7a?payRunId=${encodeURIComponent(data.craRemittancePayRunId)}`}
              className="dashboard-stat-link"
            >
              {formatMoney(data.craRemittanceAmount, locale)}
            </Link>
          ) : (
            <strong>—</strong>
          )}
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
          <Link href={action.href} className="button-primary">
            {t("runPayroll")}
          </Link>
          <Link href="/contractors/payments?batch=1" className="button-secondary">
            {t("payContractors")}
          </Link>
          <Link href="/employees/new" className="button-secondary">
            {t("addEmployee")}
          </Link>
        </div>
        <details className="dashboard-advanced">
          <summary>{t("advancedSettings")}</summary>
          <div className="stack" style={{ marginTop: "0.65rem" }}>
            <label className="settings-switch">
              <span>{t("autopilot")}</span>
              <span className="settings-switch-label" data-on={Boolean(data?.autoRunEnabled)}>
                {data?.autoRunEnabled ? t("autopilotOn") : ""}
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={Boolean(data?.autoRunEnabled)}
                disabled={loading || autoBusy}
                onChange={(e) => void toggleAutoRun(e.target.checked)}
              />
              <span className="settings-switch-track" aria-hidden />
            </label>
            <p className="muted field-hint">
              {t("autopilotHint", { count: data?.autoRunDaysBefore ?? 2 })}
            </p>
            <div className="inline-actions">
              <Link href="/company-settings" className="button-link">
                {tNav("settings")}
              </Link>
              <Link href="/company-settings?tab=payrollSettings" className="button-link">
                {t("payrollSettingsLink")}
              </Link>
              <Link href="/reports" className="button-link">
                {tNav("reports")}
              </Link>
            </div>
          </div>
        </details>
      </section>

    </div>
  );
}
