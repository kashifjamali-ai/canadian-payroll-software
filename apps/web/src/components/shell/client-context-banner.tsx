"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { CompanySwitcher } from "@/components/company-switcher";
import { apiFetch } from "@/lib/auth/fetch";

type CompanyOption = {
  id: string;
  legalName: string;
  role: string;
};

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

  async function backToFirm() {
    setBusy(true);
    await apiFetch("/api/companies/clear-active", {
      method: "POST",
      body: "{}",
    });
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="client-context-banner" role="region" aria-label={t("accountantViewLabel")}>
      <div className="client-context-banner-main">
        <strong>{t("accountantViewBanner", { client: clientName })}</strong>
        {firmName ? (
          <span className="muted">
            {t("accountantPortal")}: {firmName}
          </span>
        ) : null}
      </div>
      <div className="client-context-banner-actions">
        <button
          type="button"
          className="button-secondary"
          disabled={busy}
          onClick={() => void backToFirm()}
        >
          {t("backToAccountantPortal")}
        </button>
        <Link href="/clients" className="button-link">
          {t("clients")}
        </Link>
        <CompanySwitcher companies={companies} activeCompanyId={activeCompanyId} />
      </div>
    </div>
  );
}
