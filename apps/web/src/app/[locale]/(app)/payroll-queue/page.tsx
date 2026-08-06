import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireAppContext } from "@/lib/tenant/guards";
import { OrganizationType } from "@prisma/client";

type PageProps = { params: Promise<{ locale: string }> };

export default async function PayrollQueuePage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = await requireAppContext(locale);
  const t = await getTranslations("payrollQueue");

  if (ctx.mode !== OrganizationType.ACCOUNTING_FIRM) {
    return (
      <section className="card">
        <h1>{t("title")}</h1>
        <p className="muted">{t("employerOnlyNote")}</p>
      </section>
    );
  }

  return (
    <section className="card stack">
      <h1>{t("title")}</h1>
      <p className="muted">{t("body")}</p>
    </section>
  );
}
