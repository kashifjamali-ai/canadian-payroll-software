"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { CompanySwitcher } from "@/components/company-switcher";
import { apiFetch } from "@/lib/auth/fetch";

type CompanyOption = {
  id: string;
  legalName: string;
  role: string;
};

/**
 * Single blue info banner when accountant is inside a client workspace.
 * No portal badges, no duplicated "Accountant View" labels.
 */
export function ClientContextBanner({
  clientName,
  firmName,
  companies,
  activeCompanyId,
}: {
  clientName: string;
  firmName?: string | null;
  companies: CompanyOption[];
  activeCompanyId: string | null;
}) {
  const t = useTranslations("nav");
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function returnToFirm() {
    setBusy(true);
    await apiFetch("/api/companies/clear-active", {
      method: "POST",
      body: "{}",
    });
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="client-context-banner client-context-banner-info" role="status">
      <div className="client-context-banner-main">
        <strong>{t("viewingClient", { client: clientName })}</strong>
        {firmName ? (
          <span className="muted">
            {t("firmLabel")}: {firmName}
          </span>
        ) : null}
      </div>
      <div className="client-context-banner-actions">
        <button
          type="button"
          className="button-secondary"
          disabled={busy}
          onClick={() => void returnToFirm()}
        >
          {t("returnToFirm")}
        </button>
        <CompanySwitcher
          companies={companies}
          activeCompanyId={activeCompanyId}
          label={t("switchClient")}
        />
      </div>
    </div>
  );
}
