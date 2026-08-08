"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";

type LinkedRun = { id: string; payrollNumber: string | null };

type WizardSeed = {
  payGroupId?: string | null;
  selectedEmployeeIds?: string[];
};

type HistoryRun = {
  id: string;
  payrollNumber?: string | null;
  status: string;
  totalGross: number | null;
  locked?: boolean;
  payPeriod: { label: string };
  canReopen?: boolean;
  canVoid?: boolean;
  canDelete?: boolean;
  voidReason?: string | null;
  linkedOriginal?: LinkedRun | null;
  linkedReversal?: LinkedRun | null;
  wizardState?: WizardSeed | null;
};

export function PayrollCompleteClient({ locale }: { locale: string }) {
  const t = useTranslations("payrollComplete");
  const tOptions = useTranslations("options");
  const router = useRouter();
  const [runs, setRuns] = useState<HistoryRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [voidTarget, setVoidTarget] = useState<HistoryRun | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [correctedSeed, setCorrectedSeed] = useState<{
    payGroupId: string | null;
    selectedEmployeeIds: string[];
    voidedNumber: string;
  } | null>(null);
  const [startingCorrected, setStartingCorrected] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    fetch("/api/payroll/history")
      .then((r) => r.json())
      .then((data) => setRuns(data.runs || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const currency = (n: number | null) =>
    n == null
      ? "—"
      : new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);

  function statusLabel(code: string) {
    try {
      return tOptions(`payRunStatus.${code}`);
    } catch {
      return code;
    }
  }

  function linkedLabel(run: HistoryRun) {
    if (run.linkedReversal) {
      return t("linkedReversal", {
        number: run.linkedReversal.payrollNumber || run.linkedReversal.id.slice(0, 8),
      });
    }
    if (run.linkedOriginal) {
      return t("linkedOriginal", {
        number: run.linkedOriginal.payrollNumber || run.linkedOriginal.id.slice(0, 8),
      });
    }
    return "—";
  }

  async function confirmVoid() {
    if (!voidTarget) return;
    const reason = voidReason.trim();
    if (reason.length < 3) {
      setMessage(t("voidReasonRequired"));
      return;
    }
    setBusyId(voidTarget.id);
    setMessage(null);
    const res = await apiFetch("/api/payroll/history", {
      method: "POST",
      body: JSON.stringify({
        action: "void",
        payRunId: voidTarget.id,
        reason,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusyId(null);
    if (!res.ok) {
      setMessage(data.error || t("voidFailed"));
      return;
    }
    const seed = voidTarget.wizardState;
    setCorrectedSeed({
      payGroupId: seed?.payGroupId ?? null,
      selectedEmployeeIds: seed?.selectedEmployeeIds ?? [],
      voidedNumber: voidTarget.payrollNumber || voidTarget.id.slice(0, 8),
    });
    setVoidTarget(null);
    setVoidReason("");
    setMessage(t("voidSuccess"));
    load();
  }

  async function startCorrectedRun() {
    if (!correctedSeed) return;
    setStartingCorrected(true);
    setMessage(null);
    try {
      if (correctedSeed.payGroupId) {
        const groupRes = await apiFetch("/api/payroll/wizard", {
          method: "PATCH",
          body: JSON.stringify({ payGroupId: correctedSeed.payGroupId, step: 1 }),
        });
        if (!groupRes.ok) {
          const data = await groupRes.json().catch(() => ({}));
          setMessage(data.error || t("correctedRunFailed"));
          setStartingCorrected(false);
          return;
        }
      }
      if (correctedSeed.selectedEmployeeIds.length > 0) {
        const empRes = await apiFetch("/api/payroll/wizard", {
          method: "PATCH",
          body: JSON.stringify({
            selectedEmployeeIds: correctedSeed.selectedEmployeeIds,
            step: 2,
          }),
        });
        if (!empRes.ok) {
          const data = await empRes.json().catch(() => ({}));
          setMessage(data.error || t("correctedRunFailed"));
          setStartingCorrected(false);
          return;
        }
      }
      setCorrectedSeed(null);
      router.push("/payroll?step=1");
    } catch {
      setMessage(t("correctedRunFailed"));
      setStartingCorrected(false);
    }
  }

  async function deleteDraft(run: HistoryRun) {
    if (!run.canDelete) return;
    if (!window.confirm(t("deleteConfirm"))) return;
    setBusyId(run.id);
    setMessage(null);
    const res = await apiFetch("/api/payroll/history", {
      method: "POST",
      body: JSON.stringify({ action: "delete", payRunId: run.id }),
    });
    const data = await res.json().catch(() => ({}));
    setBusyId(null);
    if (!res.ok) {
      setMessage(data.error || t("deleteFailed"));
      return;
    }
    setMessage(t("deleteSuccess"));
    load();
  }

  return (
    <section className="stack">
      <div className="page-header">
        <div>
          <h1>{t("historyPageTitle")}</h1>
          <p className="muted">{t("historyPageSubtitle")}</p>
        </div>
        <Link href="/payroll" className="button-primary">
          {t("runPayroll")}
        </Link>
      </div>

      {message ? <p className="form-message">{message}</p> : null}

      {correctedSeed ? (
        <section className="card stack" aria-live="polite">
          <h2>{t("correctedRunTitle")}</h2>
          <p className="muted">
            {t("correctedRunHelp", { number: correctedSeed.voidedNumber })}
          </p>
          <div className="inline-actions">
            <button
              type="button"
              className="button-primary"
              disabled={startingCorrected}
              onClick={() => void startCorrectedRun()}
            >
              {t("correctedRunAction")}
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={startingCorrected}
              onClick={() => setCorrectedSeed(null)}
            >
              {t("correctedRunDismiss")}
            </button>
          </div>
        </section>
      ) : null}

      <section className="card stack">
        <h2>{t("historyTitle")}</h2>
        {loading ? (
          <p className="muted">{t("loading")}</p>
        ) : runs.length === 0 ? (
          <p className="muted">{t("noHistory")}</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("colPayrollNumber")}</th>
                  <th>{t("colPeriod")}</th>
                  <th>{t("colStatus")}</th>
                  <th>{t("colGross")}</th>
                  <th>{t("colLinked")}</th>
                  <th>{t("colActions")}</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td>{run.payrollNumber || "—"}</td>
                    <td>{run.payPeriod.label}</td>
                    <td>
                      {statusLabel(run.status)}
                      {run.voidReason ? (
                        <div className="muted" style={{ fontSize: "0.85em" }}>
                          {t("voidReasonLabel", { reason: run.voidReason })}
                        </div>
                      ) : null}
                    </td>
                    <td>{currency(run.totalGross)}</td>
                    <td>{linkedLabel(run)}</td>
                    <td>
                      <div className="inline-actions">
                        {run.canDelete ? (
                          <>
                            <Link
                              href={
                                run.status === "REVIEW" || run.status === "PREVIEW"
                                  ? "/payroll?step=4"
                                  : "/payroll"
                              }
                              className="button-primary button-compact"
                            >
                              {t("resumeDraft")}
                            </Link>
                            <button
                              type="button"
                              className="button-link"
                              disabled={busyId === run.id}
                              onClick={() => void deleteDraft(run)}
                            >
                              {t("deleteDraft")}
                            </button>
                          </>
                        ) : null}
                        {!run.canDelete ? (
                          <Link
                            href={`/payroll/history/${run.id}`}
                            className="button-link"
                          >
                            {t("view")}
                          </Link>
                        ) : null}
                        {run.canVoid ? (
                          <button
                            type="button"
                            className="button-secondary"
                            disabled={busyId === run.id}
                            onClick={() => {
                              setVoidTarget(run);
                              setVoidReason("");
                              setMessage(null);
                            }}
                          >
                            {t("voidAction")}
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted">{t("voidHelp")}</p>
      </section>

      {voidTarget ? (
        <div className="payroll-details-backdrop" role="presentation" onClick={() => setVoidTarget(null)}>
          <div
            className="payroll-details-panel card stack"
            role="dialog"
            aria-modal="true"
            aria-labelledby="void-run-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="void-run-title">{t("voidTitle")}</h2>
            <p className="muted">
              {t("voidBody", {
                number: voidTarget.payrollNumber || voidTarget.id.slice(0, 8),
              })}
            </p>
            <label>
              {t("voidReason")}
              <textarea
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                rows={3}
                maxLength={2000}
                placeholder={t("voidReasonPlaceholder")}
              />
            </label>
            <div className="wizard-actions">
              <button
                type="button"
                className="button-secondary"
                disabled={busyId === voidTarget.id}
                onClick={() => setVoidTarget(null)}
              >
                {t("voidCancel")}
              </button>
              <button
                type="button"
                className="button-primary"
                disabled={busyId === voidTarget.id || voidReason.trim().length < 3}
                onClick={() => void confirmVoid()}
              >
                {t("voidConfirm")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
