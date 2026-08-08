"use client";

import { useTranslations } from "next-intl";

export type PaymentReceiptData = {
  id: string;
  paidOn: string;
  amount: number;
  description: string | null;
  taxYear: number;
  contractor: {
    id: string;
    legalName: string;
    contractorNumber: string;
  };
  company: {
    legalName: string;
    operatingName?: string | null;
    addressLine1?: string | null;
    addressLine2?: string | null;
    city?: string | null;
    provinceCode?: string | null;
    postalCode?: string | null;
  } | null;
};

export function PaymentReceiptCard({
  locale,
  payment,
  actions,
}: {
  locale: string;
  payment: PaymentReceiptData;
  actions?: React.ReactNode;
}) {
  const t = useTranslations("contractors");
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "CAD",
  }).format(payment.amount);

  const companyLines = [
    payment.company?.legalName,
    payment.company?.addressLine1,
    payment.company?.addressLine2,
    [payment.company?.city, payment.company?.provinceCode, payment.company?.postalCode]
      .filter(Boolean)
      .join(" "),
  ].filter(Boolean);

  function printReceipt() {
    window.print();
  }

  return (
    <section className="card stack contractor-payment-receipt" aria-live="polite">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h2>{t("receiptTitle")}</h2>
        <button type="button" className="button-secondary button-compact" onClick={printReceipt}>
          {t("printReceipt")}
        </button>
      </div>

      <div className="contractor-receipt-print">
        {companyLines.length ? (
          <div className="contractor-receipt-company">
            {companyLines.map((line) => (
              <p key={String(line)} className="muted">
                {line}
              </p>
            ))}
          </div>
        ) : null}
        <dl className="review-dl">
          <dt>{t("colName")}</dt>
          <dd>
            {payment.contractor.legalName}
            {payment.contractor.contractorNumber
              ? ` · ${payment.contractor.contractorNumber}`
              : ""}
          </dd>
          <dt>{t("amount")}</dt>
          <dd>{money}</dd>
          <dt>{t("description")}</dt>
          <dd>{payment.description || "—"}</dd>
          <dt>{t("taxYear")}</dt>
          <dd>{payment.taxYear}</dd>
          <dt>{t("paidOn")}</dt>
          <dd>{new Date(payment.paidOn).toLocaleDateString(locale)}</dd>
        </dl>
      </div>

      {actions ? <div className="wizard-actions">{actions}</div> : null}
    </section>
  );
}
