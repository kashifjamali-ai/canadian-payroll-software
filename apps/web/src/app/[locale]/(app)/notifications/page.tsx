import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireCompanyContext } from "@/lib/tenant/guards";
import { NotificationsPageClient } from "./notifications-client";

type PageProps = { params: Promise<{ locale: string }> };

export default async function NotificationsPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);
  const t = await getTranslations("notifications");

  return (
    <section className="card stack">
      <h1>{t("pageTitle")}</h1>
      <NotificationsPageClient locale={locale} />
    </section>
  );
}
