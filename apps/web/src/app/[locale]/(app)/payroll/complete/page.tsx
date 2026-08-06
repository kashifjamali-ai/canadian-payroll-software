import { PayrollCompleteClient } from "./payroll-complete-client";

export default async function PayrollCompletePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <PayrollCompleteClient locale={locale} />;
}
