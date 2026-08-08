import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { requireCompanyContext } from "@/lib/tenant/guards";
import { ComingSoonReportClient } from "./coming-soon-report-client";

type PageProps = { params: Promise<{ locale: string }> };

export default async function ComingSoonReportPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);
  return (
    <Suspense fallback={<p className="muted">…</p>}>
      <ComingSoonReportClient />
    </Suspense>
  );
}
