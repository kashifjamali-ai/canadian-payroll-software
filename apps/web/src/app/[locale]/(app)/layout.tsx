import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { ToastProvider } from "@/components/ui/toast";
import { requireAppContext } from "@/lib/tenant/guards";

type AppLayoutProps = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function AppLayout({ children, params }: AppLayoutProps) {
  const { locale } = await params;
  const ctx = await requireAppContext(locale);
  const companies = ctx.memberships.map((m) => ({
    id: m.company.id,
    legalName: m.company.legalName,
    role: m.role,
  }));

  return (
    <ToastProvider>
      <AppShell
        user={{
          firstName: ctx.user.firstName,
          email: ctx.user.email,
        }}
        companies={companies}
        activeCompanyId={ctx.activeCompany?.id ?? null}
        orgMode={ctx.mode}
        firmName={ctx.organization?.name ?? null}
        hasActiveClient={Boolean(ctx.activeCompany)}
        clientName={ctx.activeCompany?.legalName ?? null}
      >
        {children}
      </AppShell>
    </ToastProvider>
  );
}
