import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireCompanyContext } from "@/lib/tenant/guards";
import { ReportsClient } from "./reports-client";

type PageProps = { params: Promise<{ locale: string }> };

export default async function ReportsPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);

  return <ReportsClient locale={locale} />;
}
