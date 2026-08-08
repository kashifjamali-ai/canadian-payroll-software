import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { requireCompanyContext } from "@/lib/tenant/guards";
import { Pd7aReportClient } from "./pd7a-report-client";

type PageProps = { params: Promise<{ locale: string }> };

export default async function Pd7aReportPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);
  return (
    <Suspense fallback={<p className="muted">…</p>}>
      <Pd7aReportClient locale={locale} />
    </Suspense>
  );
}
