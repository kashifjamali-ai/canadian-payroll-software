import { setRequestLocale } from "next-intl/server";
import { requireCompanyContext } from "@/lib/tenant/guards";
import { Pd7aReportClient } from "./pd7a-report-client";

type PageProps = { params: Promise<{ locale: string }> };

export default async function Pd7aReportPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);
  return <Pd7aReportClient locale={locale} />;
}
