import { setRequestLocale } from "next-intl/server";
import { requireCompanyContext, requirePermission } from "@/lib/tenant/guards";
import { CustomReportClient } from "./custom-report-client";

type PageProps = { params: Promise<{ locale: string }> };

export default async function CustomReportPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);
  await requirePermission(locale, "reports.custom");
  return <CustomReportClient locale={locale} />;
}
