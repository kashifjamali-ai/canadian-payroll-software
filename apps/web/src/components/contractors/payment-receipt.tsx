"use client";

import { useTranslations } from "next-intl";

export type PaymentReceiptData = {
  id: string;
  receiptNumber?: string | null;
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
    businessNumber?: string | null;
    addressLine1?: string | null;
    addressLine2?: string | null;
    city?: string | null;
    provinceCode?: string | null;
    postalCode?: string | null;
  } | null;
};

function companyLetterhead(company: PaymentReceiptData["company"]) {
  if (!company) return [];
  const name =
    company.operatingName && company.operatingName !== company.legalName
      ? `${company.legalName} · ${company.operatingName}`
      : company.legalName;
  const street = [company.addressLine1, company.addressLine2].filter(Boolean).join(", ");
  const locality = [company.city, company.provinceCode, company.postalCode]
    .filter(Boolean)
    .join(" ");
  const bn = company.businessNumber ? `BN ${company.businessNumber}` : null;
  return [name, street || null, locality || null, bn].filter(Boolean) as string[];
}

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
  const letterhead = companyLetterhead(payment.company);

  function printReceipt() {
    window.print();
  }

  return (
    <section className="card stack contractor-payment-receipt" aria-live="polite">
      <div className="contractor-receipt-banner">
        <div>
          <p className="contractor-receipt-banner-title">{t("receiptTitle")}</p>
          {payment.receiptNumber ? (
            <p className="contractor-receipt-banner-ref">
              {t("receiptNumber")}: {payment.receiptNumber}
            </p>
          ) : null}
        </div>
        <button type="button" className="button-secondary button-compact" onClick={printReceipt}>
          {t("printReceipt")}
        </button>
      </div>

      <div className="contractor-receipt-print">
        {letterhead.length ? (
          <div className="contractor-receipt-company">
            {letterhead.map((line, idx) => (
              <p key={`${idx}-${line}`} className={idx === 0 ? "contractor-receipt-company-name" : "muted"}>
                {line}
              </p>
            ))}
          </div>
        ) : null}

        <p className="contractor-receipt-amount" aria-label={t("amount")}>
          <span className="muted">{t("amount")}</span>
          <strong>{money}</strong>
        </p>

        <dl className="review-dl contractor-receipt-meta">
          {payment.receiptNumber ? (
            <>
              <dt>{t("receiptNumber")}</dt>
              <dd>{payment.receiptNumber}</dd>
            </>
          ) : null}
          <dt>{t("colName")}</dt>
          <dd>
            {payment.contractor.legalName}
            {payment.contractor.contractorNumber
              ? ` · ${payment.contractor.contractorNumber}`
              : ""}
          </dd>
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
