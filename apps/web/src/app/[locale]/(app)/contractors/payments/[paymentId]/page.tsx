import { setRequestLocale } from "next-intl/server";
import { requireCompanyContext } from "@/lib/tenant/guards";
import { PaymentReceiptClient } from "./payment-receipt-client";

type PageProps = {
  params: Promise<{ locale: string; paymentId: string }>;
};

export default async function ContractorPaymentReceiptPage({ params }: PageProps) {
  const { locale, paymentId } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);
  return <PaymentReceiptClient locale={locale} paymentId={paymentId} />;
}
