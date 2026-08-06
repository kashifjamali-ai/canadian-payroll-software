"use client";

import type { ReactNode } from "react";
import { OrganizationType } from "@prisma/client";
import { useTranslations } from "next-intl";
import { AppHeaderClient } from "@/components/app-header-client";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { ClientContextBanner } from "@/components/shell/client-context-banner";
import { usePathname } from "@/i18n/navigation";

type CompanyOption = {
  id: string;
  legalName: string;
  role: string;
};

function isFirmOnlyRoute(pathname: string) {
  return (
    pathname.startsWith("/clients") ||
    pathname.startsWith("/accountant-users") ||
    pathname.startsWith("/organization-settings") ||
    pathname.startsWith("/payroll-queue")
  );
}

/**
 * Firm home vs client workspace — never mix portal identities.
 * Firm routes always show firm chrome even if a client is still selected.
 */
export function AppShell({
  user,
  companies,
  activeCompanyId,
  orgMode,
  firmName,
  hasActiveClient,
  clientName,
  children,
}: {
  user: { firstName: string; email: string };
  companies: CompanyOption[];
  activeCompanyId: string | null;
  orgMode: OrganizationType;
  firmName: string | null;
  hasActiveClient: boolean;
  clientName: string | null;
  children: ReactNode;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const isFirm = orgMode === OrganizationType.ACCOUNTING_FIRM;
  const firmRoute = isFirmOnlyRoute(pathname);
  const inClientWorkspace = Boolean(isFirm && hasActiveClient && !firmRoute);

  return (
    <div
      className={`shell shell-app ${isFirm && !inClientWorkspace ? "shell-accountant" : "shell-employer"}`}
    >
      <a href="#main-content" className="skip-link">
        {t("skipToContent")}
      </a>
      <AppHeaderClient
        user={user}
        companies={companies}
        activeCompanyId={activeCompanyId}
        orgMode={orgMode}
        firmName={firmName}
        inClientWorkspace={inClientWorkspace}
        clientName={clientName}
      />
      <div className="shell-body">
        <AppSidebar
          mode={orgMode}
          firmName={firmName}
          clientName={clientName}
          inClientWorkspace={inClientWorkspace}
        />
        <div className="shell-main-column">
          {inClientWorkspace && clientName ? (
            <ClientContextBanner
              clientName={clientName}
              firmName={firmName}
              companies={companies}
              activeCompanyId={activeCompanyId}
            />
          ) : null}
          <main id="main-content" className="main content-width" tabIndex={-1}>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
