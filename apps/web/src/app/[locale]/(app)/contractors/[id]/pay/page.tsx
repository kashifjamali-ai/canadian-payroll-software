import { setRequestLocale } from "next-intl/server";
import { requireCompanyContext } from "@/lib/tenant/guards";
import { ContractorPayClient } from "./contractor-pay-client";

type PageProps = {
  params: Promise<{ locale: string; id: string }>;
};

export default async function ContractorPayPage({ params }: PageProps) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);
  return <ContractorPayClient locale={locale} contractorId={id} />;
}
