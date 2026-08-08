"use client";

import { useMemo, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/auth/fetch";

type CompanyOption = {
  id: string;
  legalName: string;
  role: string;
};

const SEARCH_THRESHOLD = 8;

export function CompanySwitcher({
  companies,
  activeCompanyId,
  label,
  emptyLabel,
}: {
  companies: CompanyOption[];
  activeCompanyId: string | null;
  label?: string;
  emptyLabel?: string;
}) {
  const t = useTranslations("company");
  const router = useRouter();
  const [value, setValue] = useState(activeCompanyId ?? "");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const switcherLabel = label || t("switcherLabel");
  const active = companies.find((c) => c.id === activeCompanyId) || companies[0];
  const searchable = companies.length >= SEARCH_THRESHOLD;

  const filtered = useMemo(() => {
    if (!search.trim()) return companies;
    const q = search.toLowerCase();
    return companies.filter((c) => c.legalName.toLowerCase().includes(q));
  }, [companies, search]);

  if (companies.length === 0) {
    return emptyLabel ? (
      <div className="company-switcher company-switcher-static">
        <span className="muted">{emptyLabel}</span>
      </div>
    ) : null;
  }

  if (companies.length === 1 && !label) {
    return (
      <div className="company-switcher company-switcher-static" aria-label={switcherLabel}>
        <span className="muted">{switcherLabel}</span>
        <strong className="company-name-display">{active.legalName}</strong>
      </div>
    );
  }

  async function switchCompany(companyId: string) {
    if (!companyId) return;
    setValue(companyId);
    setError(null);
    const response = await apiFetch("/api/companies/switch", {
      method: "POST",
      body: JSON.stringify({ companyId }),
    });
    if (!response.ok) {
      setError(t("switchFailed"));
      return;
    }
    router.refresh();
    if (typeof window !== "undefined") {
      window.location.href = "/dashboard";
    }
  }

  return (
    <div className="company-switcher">
      <label htmlFor="company-switcher">{switcherLabel}</label>
      {searchable ? (
        <input
          type="search"
          className="company-switcher-search"
          placeholder={t("switcherSearch")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={t("switcherSearch")}
        />
      ) : null}
      <select
        id="company-switcher"
        value={value || active?.id || ""}
        onChange={(event) => void switchCompany(event.target.value)}
      >
        {!activeCompanyId && emptyLabel ? (
          <option value="">{emptyLabel}</option>
        ) : null}
        {filtered.map((company) => (
          <option key={company.id} value={company.id}>
            {company.legalName}
          </option>
        ))}
      </select>
      {error ? <span className="field-error">{error}</span> : null}
    </div>
  );
}
