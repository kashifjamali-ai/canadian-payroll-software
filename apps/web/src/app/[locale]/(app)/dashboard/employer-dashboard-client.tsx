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
  craRemittanceDue: string | null;
  autoRunEnabled?: boolean;
  autoRunDaysBefore?: number;
  outstandingTasks: { id: string; label: string; href: string }[];
  pendingInvitationCount: number;
  payrollStatus: string | null;
  payrollDomainStatus: string | null;
  payrollStep: "enter" | "review" | "complete" | null;
  payrollWizardStep: number | null;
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

type NextStepAction =
  | "start"
  | "payGroup"
  | "employees"
  | "enter"
  | "review"
  | "approve"
  | "done";

function resolveNextStep(data: DashboardData | null): {
  action: NextStepAction;
  href: string;
  wizardStep: number;
} {
  if (!data?.payrollDomainStatus) {
    return { action: "start", href: "/payroll", wizardStep: 1 };
  }

  const domain = data.payrollDomainStatus;
  if (
    data.currentPayRunLocked ||
    domain === "COMPLETED" ||
    domain === "VOIDED" ||
    domain === "REVERSED" ||
    domain === "APPROVED"
  ) {
    return { action: "done", href: "/payroll/complete", wizardStep: 5 };
  }

  if (domain === "REVIEW") {
    return { action: "review", href: "/payroll?step=4", wizardStep: 4 };
  }

  const wizardStep = Math.min(Math.max(data.payrollWizardStep ?? 1, 1), 5);
  const actions: NextStepAction[] = ["payGroup", "employees", "enter", "review", "approve"];
  return {
    action: actions[wizardStep - 1] ?? "enter",
    href: `/payroll?step=${wizardStep}`,
    wizardStep,
  };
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
  const next = resolveNextStep(data);
  const ctaLabel =
    next.action === "start"
      ? t("runPayroll")
      : next.action === "done"
        ? t("viewFinalizedPayroll")
        : t("continuePayroll");

  return (
    <div className="stack dashboard-employer">
      <PageHeader title={t("welcome")} subtitle={t("beginnerSubtitle")} />

      <section className="card stack dashboard-run-payroll" aria-label={t("runPayroll")}>
        <div className="dashboard-run-top">
          <div className="stack-xs">
            <p className="dashboard-run-kicker muted">{t("nextUp")}</p>
            <h2>
              {loading ? t("loading") : t(`nextStepActions.${next.action}` as "nextStepActions.start")}
            </h2>
            <p className="muted dashboard-run-help">
              {loading
                ? "…"
                : t(`nextStepHelp.${next.action}` as "nextStepHelp.start")}
            </p>
          </div>
          {!loading && domainStatus ? (
            <StatusBadge label={statusLabel} tone={toneForPayRunStatus(domainStatus)} />
          ) : null}
        </div>

        <div className="dashboard-run-meta muted">
          <span>
            {t("currentPeriod")}:{" "}
            <strong>{loading ? "…" : (data?.upcomingPayroll?.label ?? t("statusNone"))}</strong>
          </span>
          <span>
            {t("nextPayrollDate")}:{" "}
            <strong>{loading ? "…" : formatDate(data?.nextPayDate ?? null, locale)}</strong>
          </span>
          {next.action !== "start" && next.action !== "done" ? (
            <span>
              {t("wizardProgress", { current: next.wizardStep, total: 5 })}
            </span>
          ) : null}
        </div>

        <div className="quick-actions">
          <Link href={next.href} className="button-primary">
            {ctaLabel}
          </Link>
          {next.action !== "start" && next.action !== "done" ? (
            <Link href="/payroll" className="button-secondary">
              {t("openWizard")}
            </Link>
          ) : null}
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
          <strong>{loading ? "…" : formatDate(data?.craRemittanceDue ?? null, locale)}</strong>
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
