import { setRequestLocale } from "next-intl/server";
import { requireCompanyContext } from "@/lib/tenant/guards";
import { PayPeriodReportClient } from "./pay-period-report-client";

type PageProps = { params: Promise<{ locale: string }> };

export default async function PayPeriodReportPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);
  return <PayPeriodReportClient locale={locale} />;
}
