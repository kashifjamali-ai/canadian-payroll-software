import { OrganizationType } from "@prisma/client";
import { setRequestLocale } from "next-intl/server";
import { requireAppContext } from "@/lib/tenant/guards";
import { AccountantDashboardClient } from "./accountant-dashboard-client";
import { EmployerDashboardClient } from "./employer-dashboard-client";

type PageProps = {
  params: Promise<{ locale: string }>;
};

export default async function DashboardPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  const ctx = await requireAppContext(locale);
  const isAccountant = ctx.mode === OrganizationType.ACCOUNTING_FIRM;
  const inClientWorkspace = isAccountant && Boolean(ctx.activeCompany);

  // Inside a client: employer operational dashboard. Firm home: accountant ops dashboard.
  if (isAccountant && !inClientWorkspace) {
    return <AccountantDashboardClient />;
  }

  return <EmployerDashboardClient locale={locale} />;
}
