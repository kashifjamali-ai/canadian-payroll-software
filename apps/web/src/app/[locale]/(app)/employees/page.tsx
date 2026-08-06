import { getTranslations, setRequestLocale } from "next-intl/server";

import { requireCompanyContext } from "@/lib/tenant/guards";

import { EmployeesClient } from "./employees-client";



type PageProps = { params: Promise<{ locale: string }> };



export default async function EmployeesPage({ params }: PageProps) {

  const { locale } = await params;

  setRequestLocale(locale);

  await requireCompanyContext(locale);



  return <EmployeesClient locale={locale} />;

}


