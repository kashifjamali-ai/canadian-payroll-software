import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { requireCompanyContext } from "@/lib/tenant/guards";
import { PayStubClient } from "./pay-stub-client";

type PageProps = {
  params: Promise<{ locale: string; payRunId: string; employeeId: string }>;
};

export default async function PayStubPage({ params }: PageProps) {
  const { locale, payRunId, employeeId } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);
  return (
    <Suspense fallback={<p className="muted">…</p>}>
      <PayStubClient locale={locale} payRunId={payRunId} employeeId={employeeId} />
    </Suspense>
  );
}
