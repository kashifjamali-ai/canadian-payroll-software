import type { ReactNode } from "react";
import { OrganizationType } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { ClientContextBanner } from "@/components/shell/client-context-banner";
import { ToastProvider } from "@/components/ui/toast";
import { requireAppContext } from "@/lib/tenant/guards";

type AppLayoutProps = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function AppLayout({ children, params }: AppLayoutProps) {
  const { locale } = await params;
  const ctx = await requireAppContext(locale);
  const isFirm = ctx.mode === OrganizationType.ACCOUNTING_FIRM;
  const companies = ctx.memberships.map((m) => ({
    id: m.company.id,
    legalName: m.company.legalName,
    role: m.role,
  }));
  // Firm "directory mode" when no active client, or when on firm-only routes — banner when client selected.
  const inClientWorkspace = isFirm && Boolean(ctx.activeCompany);

  return (
    <ToastProvider>
      <div
        className={`shell shell-app ${isFirm && !inClientWorkspace ? "shell-accountant" : "shell-employer"}`}
      >
        <AppHeader
          mode="app"
          user={{
            firstName: ctx.user.firstName,
            email: ctx.user.email,
          }}
          companies={companies}
          activeCompanyId={ctx.activeCompany?.id ?? null}
          orgMode={ctx.mode}
          firmName={ctx.organization?.name ?? null}
          inClientWorkspace={inClientWorkspace}
          clientName={ctx.activeCompany?.legalName ?? null}
        />
        <div className="shell-body">
          <AppSidebar
            mode={ctx.mode}
            firmName={ctx.organization?.name ?? null}
            clientName={ctx.activeCompany?.legalName ?? null}
            inClientWorkspace={inClientWorkspace}
          />
          <div className="shell-main-column">
            {inClientWorkspace && ctx.activeCompany ? (
              <ClientContextBanner
                clientName={ctx.activeCompany.legalName}
                firmName={ctx.organization?.name ?? null}
                companies={companies}
                activeCompanyId={ctx.activeCompany.id}
              />
            ) : null}
            <main className="main content-width">{children}</main>
          </div>
        </div>
      </div>
    </ToastProvider>
  );
}
