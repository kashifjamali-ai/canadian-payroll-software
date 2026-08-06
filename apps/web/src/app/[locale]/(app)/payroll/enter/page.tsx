import { EnterPayClient } from "./enter-pay-client";

export default async function EnterPayPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <EnterPayClient locale={locale} />;
}
