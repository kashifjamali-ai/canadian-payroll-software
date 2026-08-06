"use client";

import { useState } from "react";
import { OrganizationType } from "@prisma/client";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";

const EMPLOYER_NAV = [
  { href: "/dashboard", key: "dashboard" as const },
  { href: "/payroll", key: "payroll" as const },
  { href: "/employees", key: "employees" as const },
  { href: "/reports", key: "reports" as const },
  { href: "/company-settings", key: "companySettings" as const },
  { href: "/company-settings?tab=accountantAccess", key: "accountantAccess" as const },
];

const ACCOUNTANT_FIRM_NAV = [
  { href: "/dashboard", key: "accountantDashboard" as const },
  { href: "/clients", key: "clients" as const },
  { href: "/accountant-users", key: "accountantUsers" as const },
  { href: "/organization-settings", key: "organizationSettings" as const },
];

/** Firm user inside a selected client — employer portal tasks. */
const ACCOUNTANT_CLIENT_NAV = [
  { href: "/dashboard", key: "dashboard" as const },
  { href: "/payroll", key: "payroll" as const },
  { href: "/employees", key: "employees" as const },
  { href: "/reports", key: "reports" as const },
  { href: "/company-settings", key: "companySettings" as const },
];

export function AppSidebar({
  mode,
  firmName,
  clientName,
  inClientWorkspace,
}: {
  mode: OrganizationType;
  firmName?: string | null;
  clientName?: string | null;
  inClientWorkspace?: boolean;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const isFirm = mode === OrganizationType.ACCOUNTING_FIRM;
  // Portal mode is computed by AppShell; treat prop as authoritative.
  const clientMode = Boolean(isFirm && inClientWorkspace && clientName);

  async function backToFirm() {
    setBusy(true);
    await apiFetch("/api/companies/clear-active", {
      method: "POST",
      body: "{}",
    });
    router.push("/dashboard");
    router.refresh();
  }
  const items = !isFirm
    ? EMPLOYER_NAV
    : clientMode
      ? ACCOUNTANT_CLIENT_NAV
      : ACCOUNTANT_FIRM_NAV;
  const portalClass = isFirm
    ? clientMode
      ? "portal-employer-via-accountant"
      : "portal-accountant"
    : "portal-employer";

  return (
    <aside className={`app-sidebar ${portalClass}`} aria-label={t("mainNav")}>
      <div className="app-sidebar-context">
        <span className="app-sidebar-eyebrow">
          {isFirm && !clientMode ? t("accountantPortal") : t("employerPortal")}
        </span>
        <strong className="app-sidebar-context-name">
          {clientMode
            ? clientName
            : isFirm
              ? firmName || t("organizationSettings")
              : clientName || t("companySettings")}
        </strong>
        {isFirm && !clientMode ? (
          <span className="muted app-sidebar-client">{t("noClientSelected")}</span>
        ) : null}
      </div>
      <nav className="app-sidebar-nav">
        {items.map((item) => {
          const hrefPath = item.href.split("?")[0];
          const active =
            pathname === hrefPath || pathname.startsWith(`${hrefPath}/`);
          return (
            <Link
              key={`${item.key}-${item.href}`}
              href={item.href}
              className="app-sidebar-link"
              data-active={active ? "true" : "false"}
              aria-current={active ? "page" : undefined}
            >
              {t(item.key)}
            </Link>
          );
        })}
      </nav>
      {clientMode ? (
        <div className="app-sidebar-footer">
          <button
            type="button"
            className="button-link"
            disabled={busy}
            onClick={() => void backToFirm()}
          >
            {t("backToAccountantPortal")}
          </button>
        </div>
      ) : null}
    </aside>
  );
}
