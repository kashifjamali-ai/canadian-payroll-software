import { setRequestLocale } from "next-intl/server";
import { requireCompanyContext } from "@/lib/tenant/guards";
import { ContractorsClient } from "./contractors-client";

type PageProps = { params: Promise<{ locale: string }> };

export default async function ContractorsPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);
  return <ContractorsClient locale={locale} />;
}
