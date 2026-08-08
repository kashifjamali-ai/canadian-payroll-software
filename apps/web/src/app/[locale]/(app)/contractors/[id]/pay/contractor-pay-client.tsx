"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  RateQuantityAmount,
  computeRateTimesQuantity,
} from "@/components/payroll/rate-quantity-amount";
import {
  PaymentReceiptCard,
  type PaymentReceiptData,
} from "@/components/contractors/payment-receipt";
import { PageHeader } from "@/components/shell/page-header";
import { apiFetch } from "@/lib/auth/fetch";

type Contractor = {
  id: string;
  contractorNumber: string;
  legalName: string;
  defaultRate: number | null;
  rateUnit: string | null;
  paymentTerms: string | null;
};

type Payment = {
  id: string;
  receiptNumber?: string | null;
  paidOn: string;
  amount: number;
  description: string | null;
  invoiceRef: string | null;
  taxYear: number;
  contractorName?: string;
  contractorNumber?: string;
};

function quantityLabelKey(rateUnit: string | null) {
  if (rateUnit === "HOURLY") return "quantityHours" as const;
  if (rateUnit === "PER_MILE") return "quantityMiles" as const;
  if (rateUnit === "PER_PROJECT") return "quantityProjects" as const;
  return "quantityUnits" as const;
}

export function ContractorPayClient({
  locale,
  contractorId,
}: {
  locale: string;
  contractorId: string;
}) {
  const t = useTranslations("contractors");
  const [contractor, setContractor] = useState<Contractor | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [rate, setRate] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState<PaymentReceiptData | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/contractors").then((r) => r.json()),
      fetch(`/api/contractors/${contractorId}/payments`).then((r) => r.json()),
    ])
      .then(([listData, payData]) => {
        const found = (listData.contractors || []).find(
          (c: Contractor) => c.id === contractorId,
        ) as Contractor | undefined;
        setContractor(found || null);
        if (found?.defaultRate != null) setRate(String(found.defaultRate));
        setPayments(payData.payments || []);
      })
      .finally(() => setLoading(false));
  }, [contractorId]);

  useEffect(() => {
    load();
  }, [load]);

  const amount = useMemo(
    () => computeRateTimesQuantity(rate, quantity),
    [rate, quantity],
  );

  const money = (n: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);

  async function loadReceipt(paymentId: string) {
    const res = await fetch(`/api/contractors/payments/${paymentId}`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.payment) setReceipt(data.payment);
  }

  async function savePayment(e: FormEvent) {
    e.preventDefault();
    if (!contractor) return;
    if (!(amount > 0)) {
      setError(t("amountRequired"));
      return;
    }
    setSaving(true);
    setMessage(null);
    setError(null);
    const res = await apiFetch(`/api/contractors/${contractorId}/payments`, {
      method: "POST",
      body: JSON.stringify({
        paidOn: new Date().toISOString(),
        amount,
        description: description.trim() || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error || t("paymentFailed"));
      return;
    }
    setMessage(t("paymentSaved"));
    setDescription("");
    setQuantity("1");
    setPayments((prev) => [data.payment, ...prev]);
    await loadReceipt(data.payment.id);
  }

  if (loading) {
    return <p className="muted">{t("loading")}</p>;
  }

  if (!contractor) {
    return (
      <div className="stack">
        <PageHeader title={t("payFlowTitle")} />
        <p className="field-error" role="alert">
          {t("notFound")}
        </p>
        <Link href="/contractors" className="button-secondary">
          {t("backToList")}
        </Link>
      </div>
    );
  }

  return (
    <div className="stack contractor-pay-flow">
      <PageHeader
        title={t("payFlowTitle")}
        subtitle={t("payFlowHelp")}
        actions={
          <div className="inline-actions">
            <Link href="/contractors/payments" className="button-secondary">
              {t("companyPaymentsTitle")}
            </Link>
            <Link href="/contractors" className="button-secondary">
              {t("backToList")}
            </Link>
          </div>
        }
      />

      <p className="muted">
        {contractor.legalName} · {contractor.contractorNumber}
      </p>
      {message ? <p className="badge ok">{message}</p> : null}
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}

      {receipt ? (
        <PaymentReceiptCard
          locale={locale}
          payment={receipt}
          actions={
            <button
              type="button"
              className="button-primary"
              onClick={() => setReceipt(null)}
            >
              {t("recordAnother")}
            </button>
          }
        />
      ) : (
        <section className="card stack">
          <h2>{t("enterPayment")}</h2>
          <p className="muted">
            {contractor.paymentTerms
              ? `${t("paymentTerms")}: ${contractor.paymentTerms}`
              : null}
          </p>
          <form className="stack" onSubmit={(e) => void savePayment(e)}>
            <RateQuantityAmount
              locale={locale}
              rateLabel={t("defaultRate")}
              quantityLabel={t(quantityLabelKey(contractor.rateUnit))}
              amountLabel={t("amount")}
              rate={rate}
              quantity={quantity}
              onRateChange={setRate}
              onQuantityChange={setQuantity}
              rateHint={t("rateQuantityHint")}
            />
            <label>
              {t("description")}
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={200}
              />
            </label>
            <div className="wizard-actions">
              <Link href="/contractors" className="button-secondary">
                {t("cancelWizard")}
              </Link>
              <button
                type="submit"
                className="button-primary"
                disabled={saving || !(amount > 0)}
              >
                {t("savePayment")}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="card stack">
        <h2>{t("paymentsTitle")}</h2>
        {payments.length === 0 ? (
          <p className="muted">{t("noPayments")}</p>
        ) : (
          <ul className="timeline payment-history-list">
            {payments.map((p) => (
              <li key={p.id} className="timeline-item">
                <span className="timeline-dot" aria-hidden />
                <div className="payment-history-row">
                  <Link href={`/contractors/payments/${p.id}`} className="payment-history-amount">
                    {money(p.amount)}
                  </Link>
                  <p className="timeline-meta muted">
                    {p.contractorName || contractor.legalName}
                    {p.receiptNumber ? ` · ${p.receiptNumber}` : ""}
                    {` · ${new Date(p.paidOn).toLocaleDateString(locale)}`}
                    {` · ${t("taxYear")} ${p.taxYear}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
