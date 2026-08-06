import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CompanySettingsClient } from "./company-settings-client";
import { friendlyCompanyRole } from "@/lib/rbac/friendly-roles";
import { requireCompanyContext } from "@/lib/tenant/guards";

type PageProps = { params: Promise<{ locale: string }> };

export default async function CompanySettingsPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = await requireCompanyContext(locale);
  const t = await getTranslations("company");

  return (
    <Suspense fallback={<p className="muted">{t("loading")}</p>}>
      <CompanySettingsClient
        initial={{
          legalName: ctx.activeCompany.legalName,
          provinceCode: ctx.activeCompany.provinceCode,
          role: friendlyCompanyRole(ctx.activeMembership.role),
        }}
        title={t("settingsTitle")}
      />
    </Suspense>
  );
}
