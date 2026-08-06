"use client";

import { OrganizationType } from "@prisma/client";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const EMPLOYER_NAV = [
  { href: "/dashboard", key: "dashboard" as const },
  { href: "/employees", key: "employees" as const },
  { href: "/payroll", key: "payroll" as const },
  { href: "/reports", key: "reports" as const },
  { href: "/company-settings", key: "settings" as const },
];

const ACCOUNTANT_NAV = [
  { href: "/dashboard", key: "dashboard" as const },
  { href: "/clients", key: "clients" as const },
  { href: "/payroll", key: "payroll" as const },
  { href: "/reports", key: "reports" as const },
  { href: "/organization-settings", key: "organizationSettings" as const },
];

export function AppNav({ mode }: { mode: OrganizationType }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const items =
    mode === OrganizationType.ACCOUNTING_FIRM ? ACCOUNTANT_NAV : EMPLOYER_NAV;

  return (
    <nav className="nav" aria-label="Main">
      {items.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.key}
            href={item.href}
            data-active={active ? "true" : "false"}
          >
            {t(item.key)}
          </Link>
        );
      })}
    </nav>
  );
}
