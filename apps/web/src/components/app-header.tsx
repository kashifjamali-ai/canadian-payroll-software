import { OrganizationType } from "@prisma/client";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CompanySwitcher } from "./company-switcher";
import { LanguageSwitcher } from "./language-switcher";
import { UserMenu } from "./user-menu";

type HeaderCompany = {
  id: string;
  legalName: string;
  role: string;
};

export async function AppHeader({
  mode,
  user,
  companies,
  activeCompanyId,
  orgMode,
  firmName,
  inClientWorkspace,
  clientName,
}: {
  mode: "auth" | "app";
  user?: { firstName: string; email: string } | null;
  companies?: HeaderCompany[];
  activeCompanyId?: string | null;
  orgMode?: OrganizationType;
  firmName?: string | null;
  inClientWorkspace?: boolean;
  clientName?: string | null;
}) {
  const tApp = await getTranslations("app");
  const tAuth = await getTranslations("auth");
  const tNav = await getTranslations("nav");

  const isFirm = orgMode === OrganizationType.ACCOUNTING_FIRM;
  const showEmployerSwitcher =
    mode === "app" &&
    companies &&
    companies.length > 0 &&
    (!isFirm || inClientWorkspace);

  return (
    <header
      className={`header ${isFirm && !inClientWorkspace ? "header-accountant" : "header-employer"}`}
    >
      <div className="header-left">
        <div className="brand">
          <Link href={mode === "app" ? "/dashboard" : "/login"} className="brand-name">
            {tApp("name")}
          </Link>
          {mode === "auth" ? (
            <div className="brand-tagline">{tApp("tagline")}</div>
          ) : null}
        </div>
        {mode === "app" ? (
          <span className="badge info header-portal-badge">
            {isFirm && !inClientWorkspace
              ? tNav("accountantPortal")
              : tNav("employerPortal")}
          </span>
        ) : null}
        {mode === "app" && isFirm && firmName ? (
          <span className="header-firm-name muted" title={firmName}>
            {firmName}
          </span>
        ) : null}
        {mode === "app" && !isFirm && clientName ? (
          <span className="header-firm-name" title={clientName}>
            {clientName}
          </span>
        ) : null}
        {mode === "app" && inClientWorkspace && clientName ? (
          <span className="header-firm-name" title={clientName}>
            {clientName}
          </span>
        ) : null}
      </div>
      <div className="header-actions">
        {showEmployerSwitcher ? (
          <CompanySwitcher
            companies={companies!}
            activeCompanyId={activeCompanyId ?? null}
          />
        ) : null}
        {mode === "app" && isFirm && !inClientWorkspace && companies && companies.length > 0 ? (
          <CompanySwitcher
            companies={companies}
            activeCompanyId={activeCompanyId ?? null}
          />
        ) : null}
        {mode === "app" ? (
          <Link href="/notifications" className="button-link" aria-label={tNav("notifications")}>
            {tNav("notifications")}
          </Link>
        ) : null}
        <LanguageSwitcher />
        {mode === "app" && user ? (
          <UserMenu firstName={user.firstName} email={user.email} />
        ) : (
          <Link href="/login" className="button-link">
            {tAuth("login")}
          </Link>
        )}
      </div>
    </header>
  );
}
