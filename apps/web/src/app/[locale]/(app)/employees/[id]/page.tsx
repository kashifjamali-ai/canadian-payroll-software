import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireCompanyContext } from "@/lib/tenant/guards";
import { EmployeeDetailClient } from "./employee-detail-client";

type PageProps = { params: Promise<{ locale: string; id: string }> };

export default async function EmployeeDetailPage({ params }: PageProps) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);

  return <EmployeeDetailClient employeeId={id} locale={locale} />;
}
