"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";

type ReviewItem = {
  employeeId: string;
  name: string;
  payType: string;
  grossPreview: number | null;
  paymentMethod: string | null;
};

type Warning = {
  code: string;
  messageKey: string;
  employeeName?: string;
};

type PayRun = {
  id: string;
  status: string;
  version?: number;
  payrollNumber?: string | null;
  totalGross: number | null;
  payPeriod: {
    label: string;
    startDate: string;
    endDate: string;
    payDate: string;
  };
};

export function PayrollReviewClient({ locale }: { locale: string }) {
  const t = useTranslations("payrollReview");
  const tOptions = useTranslations("options");
  const router = useRouter();
  const [payRun, setPayRun] = useState<PayRun | null>(null);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/payroll/review")
      .then((r) => r.json())
      .then((data) => {
        setPayRun(data.payRun);
        setItems(data.items || []);
        setWarnings(data.warnings || []);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const currency = (n: number | null) =>
    n == null
      ? "—"
      : new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);

  function payTypeLabel(code: string) {
    try {
      return tOptions(`payType.${code}`);
    } catch {
      return code;
    }
  }

  function paymentLabel(code: string | null) {
    if (!code) return t("paymentNotSet");
    const key =
      code === "DIRECT_DEPOSIT" || code === "direct_deposit"
        ? "payDirectDeposit"
        : code === "CHEQUE" || code === "cheque"
          ? "payCheque"
          : code === "MANUAL" || code === "manual"
            ? "payManual"
            : null;
    if (!key) return code;
    try {
      return tOptions(key);
    } catch {
      return code;
    }
  }

  function warningText(w: Warning) {
    try {
      return t(w.messageKey as "warnMissingSin", { name: w.employeeName ?? "" });
    } catch {
      return w.messageKey;
    }
  }

  async function approve() {
    setBusy(true);
    setMessage(null);
    const res = await apiFetch("/api/payroll/review", {
      method: "POST",
      body: JSON.stringify({
        action: "approve",
        expectedVersion: payRun?.version,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (res.ok && data.redirectTo) {
      router.push(data.redirectTo);
      router.refresh();
    } else {
      setMessage(data.error || t("approveFailed"));
    }
  }

  if (loading) return <p className="muted">{t("loading")}</p>;

  return (
    <section className="stack">
      <div className="page-header">
        <div>
          <h1>{t("title")}</h1>
          <p className="muted">{t("subtitle")}</p>
        </div>
        <Link href="/payroll/enter" className="button-link">
          {t("backToEnter")}
        </Link>
      </div>

      {payRun ? (
        <div className="card stack">
          <p>
            <strong>{payRun.payPeriod.label}</strong>
            {" · "}
            {new Date(payRun.payPeriod.startDate).toLocaleDateString(locale)}
            {" – "}
            {new Date(payRun.payPeriod.endDate).toLocaleDateString(locale)}
            {" · "}
            {t("payDate")}: {new Date(payRun.payPeriod.payDate).toLocaleDateString(locale)}
          </p>
          <p className="muted">{t("grossOnlyNote")}</p>
          <p className="muted">{t("completedMeaning")}</p>
        </div>
      ) : null}

      {warnings.length > 0 ? (
        <div className="card stack" role="region" aria-label={t("warningsTitle")}>
          <h2>{t("warningsTitle")}</h2>
          <p className="muted">{t("warningsNote")}</p>
          <ul className="warning-list">
            {warnings.map((w, idx) => (
              <li key={`${w.code}-${w.employeeName ?? ""}-${idx}`}>{warningText(w)}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="table-wrap card">
        <table className="data-table payroll-review-table">
          <thead>
            <tr>
              <th>{t("colEmployee")}</th>
              <th>{t("colPayType")}</th>
              <th>{t("colGrossPreview")}</th>
              <th>{t("colDeductions")}</th>
              <th>{t("colEmployerCost")}</th>
              <th>{t("colPaymentMethod")}</th>
              <th>{t("colEdit")}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.employeeId}>
                <td>{item.name}</td>
                <td>{payTypeLabel(item.payType)}</td>
                <td>
                  <strong>{currency(item.grossPreview)}</strong>
                </td>
                <td className="muted">{t("futureArea")}</td>
                <td className="muted">{t("futureArea")}</td>
                <td>{paymentLabel(item.paymentMethod)}</td>
                <td>
                  <Link href="/payroll/enter" className="button-link">
                    {t("edit")}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={2}>{t("total")}</th>
              <th>{currency(payRun?.totalGross ?? null)}</th>
              <th colSpan={4} className="muted">
                {t("futureArea")}
              </th>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="quick-actions">
        <Link href="/payroll/enter" className="button-secondary">
          {t("editEntries")}
        </Link>
        <button type="button" className="button-primary" disabled={busy} onClick={() => void approve()}>
          {t("approve")}
        </button>
      </div>

      {message ? (
        <p className="field-error" role="alert">
          {message}
        </p>
      ) : null}
    </section>
  );
}
