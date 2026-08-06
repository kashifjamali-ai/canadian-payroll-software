"use client";

import { OrganizationType } from "@prisma/client";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CompanySwitcher } from "./company-switcher";
import { LanguageSwitcher } from "./language-switcher";
import { UserMenu } from "./user-menu";

type HeaderCompany = {
  id: string;
  legalName: string;
  role: string;
};

/**
 * Clean commercial header:
 * WageHub | Accountant Portal + Current Client (firm home)
 * WageHub | Company name (employer / in-client) — no portal badges in client mode.
 */
export function AppHeaderClient({
  user,
  companies,
  activeCompanyId,
  orgMode,
  firmName,
  inClientWorkspace,
  clientName,
}: {
  user: { firstName: string; email: string };
  companies: HeaderCompany[];
  activeCompanyId: string | null;
  orgMode: OrganizationType;
  firmName: string | null;
  inClientWorkspace: boolean;
  clientName: string | null;
}) {
  const tApp = useTranslations("app");
  const tNav = useTranslations("nav");
  const isFirm = orgMode === OrganizationType.ACCOUNTING_FIRM;
  const firmHome = isFirm && !inClientWorkspace;

  return (
    <header className={`header ${firmHome ? "header-accountant" : "header-employer"}`}>
      <div className="header-left">
        <div className="brand">
          <Link href="/dashboard" className="brand-name">
            {tApp("name")}
          </Link>
        </div>
        {firmHome ? (
          <span className="header-context-label">{tNav("accountantPortal")}</span>
        ) : null}
        {firmHome && companies.length > 0 ? (
          <CompanySwitcher
            companies={companies}
            activeCompanyId={activeCompanyId}
            label={tNav("currentClient")}
            emptyLabel={tNav("noClientSelected")}
          />
        ) : null}
        {!isFirm && clientName ? (
          <span className="header-company-name" title={clientName}>
            {clientName}
          </span>
        ) : null}
        {!isFirm && companies.length > 1 ? (
          <CompanySwitcher companies={companies} activeCompanyId={activeCompanyId} />
        ) : null}
      </div>
      <div className="header-actions">
        <button
          type="button"
          className="button-link header-search-placeholder"
          disabled
          title={tNav("searchComingSoon")}
        >
          {tNav("search")}
        </button>
        <Link href="/notifications" className="button-link" aria-label={tNav("notifications")}>
          {tNav("notifications")}
        </Link>
        <LanguageSwitcher />
        <UserMenu firstName={user.firstName} email={user.email} />
      </div>
    </header>
  );
}
