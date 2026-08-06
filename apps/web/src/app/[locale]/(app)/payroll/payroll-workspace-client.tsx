"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge, toneForPayRunStatus } from "@/components/shell/status-badge";
import { apiFetch } from "@/lib/auth/fetch";

type PayRunData = {
  id: string;
  status: string;
  step: string;
  payrollNumber?: string | null;
  locked?: boolean;
  version?: number;
  approvedAt: string | null;
  updatedAt?: string | null;
  employeeCount: number;
  totalGross: number | null;
  payPeriod: {
    label: string;
    startDate: string;
    endDate: string;
    payDate: string;
  };
};

type ReviewItem = {
  employeeId: string;
  grossPreview: number | null;
};

type Warning = {
  code: string;
  employeeId?: string;
};

type ValidateErrorItem = { code: string; message: string };

/** Conceptual UI pipeline. The backend only persists enter / review / complete —
 *  validate and approve are actions taken inside the enter and review stages. */
const STAGES = ["enter", "validate", "review", "approve", "complete"] as const;

function stageIndexForStatus(status: string) {
  switch (status) {
    case "REVIEW":
      return 2;
    case "APPROVED":
      return 3;
    case "COMPLETED":
    case "VOIDED":
    case "REVERSED":
    case "ADJUSTMENT":
      return 4;
    default:
      return 0;
  }
}

export function PayrollWorkspaceClient({ locale }: { locale: string }) {
  const t = useTranslations("payrollWorkflow");
  const ta = useTranslations("payrollAction");
  const tOptions = useTranslations("options");
  const router = useRouter();

  const [payRun, setPayRun] = useState<PayRunData | null>(null);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [permissions, setPermissions] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [validation, setValidation] = useState<{
    checked: boolean;
    ok: boolean;
    errors: ValidateErrorItem[];
  }>({ checked: false, ok: false, errors: [] });

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/payroll/current").then((r) => r.json()),
      fetch("/api/payroll/review").then((r) => r.json()),
      fetch("/api/me").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([current, review, me]) => {
        setPayRun(current.payRun ?? null);
        setItems(review.items || []);
        setWarnings(review.warnings || []);
        if (me?.permissions) setPermissions(me.permissions);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const can = useCallback(
    (permission: string) => permissions == null || permissions.includes(permission),
    [permissions],
  );

  const currency = (n: number | null) =>
    n == null
      ? "—"
      : new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" });

  const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

  const attentionIds = useMemo(() => {
    const ids = new Set<string>();
    for (const w of warnings) {
      if (w.employeeId) ids.add(w.employeeId);
    }
    return ids;
  }, [warnings]);

  const needsAttention = attentionIds.size;
  const completedEmployees = Math.max(items.length - needsAttention, 0);
  const displayGross = useMemo(() => {
    if (payRun?.totalGross != null) return payRun.totalGross;
    return items.reduce((sum, i) => sum + (i.grossPreview ?? 0), 0);
  }, [payRun, items]);
  const blockingCount =
    validation.checked && !validation.ok
      ? validation.errors.length
      : items.length === 0
        ? 1
        : 0;

  const status = payRun?.status ?? "DRAFT";
  const stageIndex = stageIndexForStatus(status);

  function statusLabel(code: string) {
    try {
      return tOptions(`payRunStatus.${code}`);
    } catch {
      return code;
    }
  }

  async function runValidate() {
    setBusy(true);
    setMessage(null);
    const res = await apiFetch("/api/payroll/validate", { method: "POST" });
    const data = await res.json();
    setBusy(false);
    setValidation({ checked: true, ok: Boolean(data.ok), errors: data.errors || [] });
    if (Array.isArray(data.warnings)) setWarnings(data.warnings);
    if (!data.ok && data.errors?.length) {
      setMessage(data.errors[0].message);
    }
  }

  async function submitForApproval() {
    setBusy(true);
    setMessage(null);
    const res = await apiFetch("/api/payroll/review", {
      method: "POST",
      body: JSON.stringify({ action: "submit" }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setValidation({
        checked: true,
        ok: false,
        errors: data.errors || [{ code: "ERROR", message: data.error }],
      });
      setMessage(data.error || ta("blockingErrors"));
      return;
    }
    setValidation({ checked: false, ok: false, errors: [] });
    load();
  }

  async function approveNow() {
    if (!payRun) return;
    setBusy(true);
    setMessage(null);
    const res = await apiFetch("/api/payroll/review", {
      method: "POST",
      body: JSON.stringify({ action: "approve", expectedVersion: payRun.version }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || "Unable to approve payroll.");
      return;
    }
    router.push("/payroll/complete");
    router.refresh();
  }

  async function returnToEnter() {
    if (!payRun) return;
    setBusy(true);
    setMessage(null);
    const res = await apiFetch("/api/payroll/history", {
      method: "POST",
      body: JSON.stringify({ action: "reopen", payRunId: payRun.id }),
    });
    setBusy(false);
    if (res.ok) {
      router.push("/payroll/enter");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setMessage(data.error || "Unable to reopen payroll.");
    }
  }

  return (
    <div className="stack">
      <PageHeader title={ta("title")} subtitle={ta("subtitle")} />

      <section className="action-center stack">
        <ol className="stage-stepper" aria-label={ta("title")}>
          {STAGES.map((stage, idx) => (
            <li
              key={stage}
              data-active={idx === stageIndex}
              data-done={idx < stageIndex}
              data-blocked={idx <= 1 && blockingCount > 0 && stageIndex === 0}
            >
              {ta(`stage${stage.charAt(0).toUpperCase()}${stage.slice(1)}` as "stageEnter")}
            </li>
          ))}
        </ol>

        {loading ? (
          <p className="muted">{t("loading")}</p>
        ) : payRun ? (
          <>
            <div className="page-header">
              <div>
                <strong>{payRun.payPeriod.label}</strong>
                <p className="muted" style={{ margin: "0.2rem 0 0" }}>
                  {formatDate(payRun.payPeriod.startDate)} – {formatDate(payRun.payPeriod.endDate)}
                  {" · "}
                  {t("payDate")}: {formatDate(payRun.payPeriod.payDate)}
                </p>
              </div>
              <StatusBadge label={statusLabel(payRun.status)} tone={toneForPayRunStatus(payRun.status)} />
            </div>

            <div className="action-center-grid">
              <div className="dashboard-widget" data-tone={needsAttention > 0 ? "warn" : "ok"}>
                <span className="muted">{ta("needsAttention")}</span>
                <strong>{needsAttention}</strong>
              </div>
              <div className="dashboard-widget">
                <span className="muted">{ta("completedEmployees")}</span>
                <strong>{completedEmployees}</strong>
              </div>
              <div className="dashboard-widget">
                <span className="muted">{t("employees")}</span>
                <strong>{payRun.employeeCount}</strong>
              </div>
              <div className="dashboard-widget" data-tone={blockingCount > 0 ? "danger" : "ok"}>
                <span className="muted">{ta("blockingErrors")}</span>
                <strong>{blockingCount}</strong>
              </div>
              <div className="dashboard-widget">
                <span className="muted">{ta("warnings")}</span>
                <strong>{warnings.length}</strong>
              </div>
              <div className="dashboard-widget">
                <span className="muted">{t("totalGross")}</span>
                <strong>{currency(displayGross)}</strong>
              </div>
              <div className="dashboard-widget">
                <span className="muted">{t("totalNet")}</span>
                <strong className="muted">{t("enginePending")}</strong>
              </div>
              {payRun.updatedAt ? (
                <div className="dashboard-widget">
                  <span className="muted">{ta("lastModified")}</span>
                  <strong>{formatDateTime(payRun.updatedAt)}</strong>
                </div>
              ) : null}
            </div>

            {status === "DRAFT" || status === "ENTER_PAY" ? (
              <div className="stack">
                {validation.checked ? (
                  validation.ok ? (
                    <p className="badge ok">{ta("noBlocking")}</p>
                  ) : (
                    <div className="alert alert-danger stack">
                      <strong>{ta("blockingErrors")}</strong>
                      <ul>
                        {validation.errors.map((e) => (
                          <li key={e.code}>{e.message}</li>
                        ))}
                      </ul>
                    </div>
                  )
                ) : null}
                <div className="quick-actions">
                  <Link href="/payroll/enter" className="button-primary">
                    {payRun.employeeCount > 0 ? t("continuePayroll") : t("startPayroll")}
                  </Link>
                  {can("payroll.enter") ? (
                    <button type="button" className="button-secondary" disabled={busy} onClick={runValidate}>
                      {ta("validatePayroll")}
                    </button>
                  ) : null}
                  {can("payroll.enter") && validation.checked && validation.ok ? (
                    <button type="button" className="button-primary" disabled={busy} onClick={submitForApproval}>
                      {ta("submitForApproval")}
                    </button>
                  ) : null}
                  {validation.checked && !validation.ok ? (
                    <Link href="/payroll/enter" className="button-link">
                      {ta("reviewIssues")}
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : status === "REVIEW" || status === "APPROVED" ? (
              <div className="stack">
                {warnings.length > 0 ? (
                  <p className="muted">
                    {ta("warnings")}: {warnings.length}
                  </p>
                ) : (
                  <p className="badge ok">{ta("noBlocking")}</p>
                )}
                <div className="quick-actions">
                  <Link href="/payroll/review" className="button-primary">
                    {ta("reviewIssues")}
                  </Link>
                  {can("payroll.approve") ? (
                    <button type="button" className="button-secondary" disabled={busy} onClick={approveNow}>
                      {ta("approvePayroll")}
                    </button>
                  ) : null}
                  {can("payroll.enter") ? (
                    <button type="button" className="button-link" disabled={busy} onClick={returnToEnter}>
                      {t("returnToEnter")}
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="stack">
                <p className="locked-banner">{ta("lockedExplain")}</p>
                <div className="quick-actions">
                  <Link href="/payroll/complete" className="button-primary">
                    {ta("viewFinalized")}
                  </Link>
                  <Link href="/payroll/complete" className="button-link">
                    {ta("historySecondary")}
                  </Link>
                </div>
              </div>
            )}

            {message ? (
              <p className="field-error" role="alert">
                {message}
              </p>
            ) : null}
          </>
        ) : (
          <div className="stack">
            <p className="muted">{t("noPeriod")}</p>
            <Link href="/payroll/enter" className="button-primary">
              {t("startPayroll")}
            </Link>
          </div>
        )}
        <p className="muted">{ta("confidenceNote")}</p>
      </section>
    </div>
  );
}
