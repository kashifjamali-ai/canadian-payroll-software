"use client";

import { useState } from "react";
import { OrganizationType } from "@prisma/client";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";

const EMPLOYER_NAV = [
  { href: "/dashboard", key: "dashboard" as const, icon: "⌂" },
  { href: "/payroll", key: "payroll" as const, icon: "◷", match: "exact" as const },
  {
    href: "/payroll/complete",
    key: "payrollHistory" as const,
    icon: "◷",
    match: "prefix" as const,
  },
  { href: "/employees", key: "employees" as const, icon: "☺" },
  { href: "/contractors", key: "contractors" as const, icon: "✎" },
  { href: "/reports", key: "reports" as const, icon: "▤" },
  { href: "/company-settings", key: "companySettings" as const, icon: "⚙" },
];

const ACCOUNTANT_FIRM_NAV = [
  { href: "/dashboard", key: "dashboard" as const, icon: "⌂" },
  { href: "/clients", key: "clients" as const, icon: "▦" },
  { href: "/accountant-users", key: "users" as const, icon: "☺" },
  { href: "/organization-settings", key: "organizationSettings" as const, icon: "⚙" },
];

const ACCOUNTANT_CLIENT_NAV = [
  { href: "/dashboard", key: "dashboard" as const, icon: "⌂" },
  { href: "/payroll", key: "payroll" as const, icon: "◷", match: "exact" as const },
  {
    href: "/payroll/complete",
    key: "payrollHistory" as const,
    icon: "◷",
    match: "prefix" as const,
  },
  { href: "/employees", key: "employees" as const, icon: "☺" },
  { href: "/contractors", key: "contractors" as const, icon: "✎" },
  { href: "/reports", key: "reports" as const, icon: "▤" },
  { href: "/company-settings", key: "companySettings" as const, icon: "⚙" },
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
      ? "portal-client-workspace"
      : "portal-accountant"
    : "portal-employer";

  return (
    <aside className={`app-sidebar ${portalClass}`} aria-label={t("mainNav")}>
      <div className="app-sidebar-context">
        <strong className="app-sidebar-context-name">
          {clientMode
            ? clientName
            : isFirm
              ? firmName || t("accountantPortal")
              : clientName || t("companySettings")}
        </strong>
        {isFirm && !clientMode ? (
          <span className="muted app-sidebar-client">{t("noClientSelected")}</span>
        ) : null}
      </div>
      <nav className="app-sidebar-nav">
        {items.map((item) => {
          const hrefPath = item.href.split("?")[0];
          const matchMode = "match" in item ? item.match : "prefix";
          const active =
            matchMode === "exact"
              ? pathname === hrefPath
              : pathname === hrefPath || pathname.startsWith(`${hrefPath}/`);
          return (
            <Link
              key={`${item.key}-${item.href}`}
              href={item.href}
              className="app-sidebar-link"
              data-active={active ? "true" : "false"}
              aria-current={active ? "page" : undefined}
            >
              <span className="app-sidebar-icon" aria-hidden>
                {item.icon}
              </span>
              <span>{t(item.key)}</span>
            </Link>
          );
        })}
      </nav>
      {clientMode ? (
        <div className="app-sidebar-footer">
          <button
            type="button"
            className="button-secondary button-block"
            disabled={busy}
            onClick={() => void backToFirm()}
          >
            {t("returnToFirm")}
          </button>
        </div>
      ) : null}
    </aside>
  );
}
