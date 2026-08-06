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
  const showEmployerSwitcher =
    companies.length > 0 && (!isFirm || inClientWorkspace);
  const showFirmSwitcher = isFirm && !inClientWorkspace && companies.length > 0;

  return (
    <header
      className={`header ${isFirm && !inClientWorkspace ? "header-accountant" : "header-employer"}`}
    >
      <div className="header-left">
        <div className="brand">
          <Link href="/dashboard" className="brand-name">
            {tApp("name")}
          </Link>
        </div>
        <span className="badge info header-portal-badge">
          {isFirm && !inClientWorkspace
            ? tNav("accountantPortal")
            : tNav("employerPortal")}
        </span>
        {isFirm && firmName ? (
          <span className="header-firm-name muted" title={firmName}>
            {firmName}
          </span>
        ) : null}
        {!isFirm && clientName ? (
          <span className="header-firm-name" title={clientName}>
            {clientName}
          </span>
        ) : null}
        {inClientWorkspace && clientName ? (
          <span className="header-firm-name" title={clientName}>
            {clientName}
          </span>
        ) : null}
      </div>
      <div className="header-actions">
        {showEmployerSwitcher || showFirmSwitcher ? (
          <CompanySwitcher
            companies={companies}
            activeCompanyId={activeCompanyId}
          />
        ) : null}
        <Link href="/notifications" className="button-link" aria-label={tNav("notifications")}>
          {tNav("notifications")}
        </Link>
        <LanguageSwitcher />
        <UserMenu firstName={user.firstName} email={user.email} />
      </div>
    </header>
  );
}
