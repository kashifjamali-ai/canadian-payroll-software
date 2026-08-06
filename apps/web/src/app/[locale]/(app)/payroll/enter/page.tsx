import { Suspense } from "react";
import { EnterPayClient } from "./enter-pay-client";

export default async function EnterPayPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <EnterPayClient locale={locale} />
    </Suspense>
  );
}
