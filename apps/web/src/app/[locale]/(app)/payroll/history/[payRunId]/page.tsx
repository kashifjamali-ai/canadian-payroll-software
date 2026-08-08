import { PayrollHistoryDetailClient } from "./payroll-history-detail-client";

export default async function PayrollHistoryDetailPage({
  params,
}: {
  params: Promise<{ locale: string; payRunId: string }>;
}) {
  const { locale, payRunId } = await params;
  return <PayrollHistoryDetailClient locale={locale} payRunId={payRunId} />;
}
