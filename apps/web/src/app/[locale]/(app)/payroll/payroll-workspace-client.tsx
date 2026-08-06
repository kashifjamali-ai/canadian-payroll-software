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
  employeeName?: string;
  message?: string;
  messageKey?: string;
};

type ValidateErrorItem = {
  code: string;
  message: string;
  employeeId?: string;
  employeeName?: string;
};

/** Conceptual UI pipeline. The backend only persists enter / review / complete —
 *  validate and approve are actions taken inside the enter and review stages. */
const STAGES = ["enter", "validate", "review", "approve", "complete"] as const;

const COMPANY_LEVEL_CODES = new Set(["NO_EMPLOYEES", "NOT_FOUND"]);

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

function fixHref(issue: { code: string; employeeId?: string }) {
  if (issue.employeeId) {
    return `/payroll/enter?focus=${encodeURIComponent(issue.employeeId)}`;
  }
  if (COMPANY_LEVEL_CODES.has(issue.code)) {
    return "/company-settings";
  }
  return "/payroll/enter";
}

export function PayrollWorkspaceClient({ locale }: { locale: string }) {
  const t = useTranslations("payrollWorkflow");
  const ta = useTranslations("payrollAction");
  const tOptions = useTranslations("options");
  const tReview = useTranslations("payrollReview");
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

  function friendlyError(issue: { code: string; message?: string; employeeName?: string }) {
    const name = issue.employeeName ?? "";
    try {
      return ta(`error${issue.code}` as "errorNO_EMPLOYEES", { name });
    } catch {
      return issue.message || issue.code;
    }
  }

  function friendlyWarning(w: Warning) {
    const key = w.messageKey ?? w.message ?? w.code;
    try {
      return tReview(key as "warnMissingSin", { name: w.employeeName ?? "" });
    } catch {
      try {
        return ta(`error${w.code}` as "errorMISSING_SIN", { name: w.employeeName ?? "" });
      } catch {
        return w.message || w.code;
      }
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
      setMessage(friendlyError(data.errors[0]));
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

  const periodLabel = payRun
    ? `${payRun.payPeriod.label} · ${formatDate(payRun.payPeriod.startDate)} – ${formatDate(payRun.payPeriod.endDate)}`
    : "—";

  return (
    <div className="stack">
      <PageHeader title={ta("title")} subtitle={ta("subtitle")} />

      <section className="action-center stack">
        <ol className="stage-stepper stage-stepper-lg" aria-label={ta("title")}>
          {STAGES.map((stage, idx) => (
            <li
              key={stage}
              data-active={idx === stageIndex}
              data-done={idx < stageIndex}
              data-blocked={idx <= 1 && blockingCount > 0 && stageIndex === 0}
            >
              <span className="stage-stepper-index" aria-hidden>
                {idx + 1}
              </span>
              {ta(`stage${stage.charAt(0).toUpperCase()}${stage.slice(1)}` as "stageEnter")}
            </li>
          ))}
        </ol>

        {loading ? (
          <p className="muted">{t("loading")}</p>
        ) : payRun ? (
          <>
            <div className="action-center-grid overview-cards">
              <div className="dashboard-widget">
                <span className="muted">{t("currentPeriod")}</span>
                <strong>{periodLabel}</strong>
                <span className="muted">
                  {t("payDate")}: {formatDate(payRun.payPeriod.payDate)}
                </span>
              </div>
              <div className="dashboard-widget">
                <span className="muted">{t("status")}</span>
                <StatusBadge label={statusLabel(payRun.status)} tone={toneForPayRunStatus(payRun.status)} />
              </div>
              <div className="dashboard-widget">
                <span className="muted">{t("employees")}</span>
                <strong>{payRun.employeeCount}</strong>
              </div>
              <div className="dashboard-widget">
                <span className="muted">{t("totalGross")}</span>
                <strong>{currency(displayGross)}</strong>
              </div>
              <div className="dashboard-widget" data-tone={warnings.length > 0 ? "warn" : "ok"}>
                <span className="muted">{ta("warnings")}</span>
                <strong>{warnings.length}</strong>
              </div>
              <div className="dashboard-widget" data-tone={blockingCount > 0 ? "danger" : "ok"}>
                <span className="muted">{ta("blockingErrors")}</span>
                <strong>{blockingCount}</strong>
              </div>
            </div>

            {validation.checked && !validation.ok && validation.errors.length > 0 ? (
              <div className="alert alert-danger stack">
                <strong>{ta("blockingErrors")}</strong>
                <ul className="issue-list">
                  {validation.errors.map((e, idx) => (
                    <li key={`${e.code}-${e.employeeId ?? idx}`}>
                      <span>{friendlyError(e)}</span>
                      <Link href={fixHref(e)} className="button-link">
                        {ta("goFix")}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {warnings.length > 0 ? (
              <div className="alert alert-warn stack">
                <strong>{ta("warnings")}</strong>
                <ul className="issue-list">
                  {warnings.map((w, idx) => (
                    <li key={`${w.code}-${w.employeeId ?? idx}`}>
                      <span>{friendlyWarning(w)}</span>
                      <Link href={fixHref(w)} className="button-link">
                        {ta("goFix")}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {validation.checked && validation.ok ? (
              <p className="badge ok">{ta("noBlocking")}</p>
            ) : null}

            {status === "DRAFT" || status === "ENTER_PAY" ? (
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
                <button
                  type="button"
                  className="button-secondary"
                  disabled
                  title={ta("comingSprint3")}
                >
                  {ta("finalizePayroll")}
                </button>
              </div>
            ) : status === "REVIEW" || status === "APPROVED" ? (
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
                <button
                  type="button"
                  className="button-secondary"
                  disabled
                  title={ta("comingSprint3")}
                >
                  {ta("finalizePayroll")}
                </button>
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
                  <button
                    type="button"
                    className="button-secondary"
                    disabled
                    title={ta("comingSprint3")}
                  >
                    {ta("fileRemittances")}
                  </button>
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
