"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  PaymentReceiptCard,
  type PaymentReceiptData,
} from "@/components/contractors/payment-receipt";
import { PageHeader } from "@/components/shell/page-header";

export function PaymentReceiptClient({
  locale,
  paymentId,
}: {
  locale: string;
  paymentId: string;
}) {
  const t = useTranslations("contractors");
  const [payment, setPayment] = useState<PaymentReceiptData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/contractors/payments/${paymentId}`)
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error || "Not found");
        if (!cancelled) setPayment(data.payment);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [paymentId]);

  if (error) {
    return (
      <div className="stack">
        <PageHeader title={t("receiptTitle")} />
        <p className="field-error" role="alert">
          {t("notFound")}
        </p>
        <Link href="/contractors/payments" className="button-secondary">
          {t("companyPaymentsTitle")}
        </Link>
      </div>
    );
  }

  if (!payment) {
    return <p className="muted">{t("loading")}</p>;
  }

  return (
    <div className="stack">
      <PageHeader
        title={t("receiptTitle")}
        subtitle={`${payment.contractor.legalName} · ${payment.contractor.contractorNumber}`}
        actions={
          <Link href="/contractors/payments" className="button-secondary">
            {t("companyPaymentsTitle")}
          </Link>
        }
      />
      <PaymentReceiptCard
        locale={locale}
        payment={payment}
        actions={
          <>
            <Link
              href={`/contractors/${payment.contractor.id}/pay`}
              className="button-secondary"
            >
              {t("recordAnother")}
            </Link>
            <Link href="/contractors/payments" className="button-primary">
              {t("companyPaymentsTitle")}
            </Link>
          </>
        }
      />
    </div>
  );
}
