import { PayrollReviewClient } from "./payroll-review-client";

export default async function PayrollReviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <PayrollReviewClient locale={locale} />;
}
