import { getTranslations, setRequestLocale } from "next-intl/server";

import { requireCompanyContext } from "@/lib/tenant/guards";

import { PayrollWorkspaceClient } from "./payroll-workspace-client";



type PageProps = { params: Promise<{ locale: string }> };



export default async function PayrollPage({ params }: PageProps) {

  const { locale } = await params;

  setRequestLocale(locale);

  await requireCompanyContext(locale);



  return <PayrollWorkspaceClient locale={locale} />;

}


