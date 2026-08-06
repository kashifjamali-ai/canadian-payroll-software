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
}: {
  companies: CompanyOption[];
  activeCompanyId: string | null;
}) {
  const t = useTranslations("company");
  const router = useRouter();
  const [value, setValue] = useState(activeCompanyId ?? "");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const active = companies.find((c) => c.id === activeCompanyId) || companies[0];
  const searchable = companies.length >= SEARCH_THRESHOLD;

  const filtered = useMemo(() => {
    if (!search.trim()) return companies;
    const q = search.toLowerCase();
    return companies.filter((c) => c.legalName.toLowerCase().includes(q));
  }, [companies, search]);

  if (companies.length === 0) return null;

  if (companies.length === 1) {
    return (
      <div className="company-switcher company-switcher-static" aria-label={t("switcherLabel")}>
        <span className="muted">{t("switcherLabel")}</span>
        <strong className="company-name-display">{active.legalName}</strong>
      </div>
    );
  }

  async function switchCompany(companyId: string) {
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
  }

  return (
    <div className="company-switcher">
      <label htmlFor="company-switcher">{t("switcherLabel")}</label>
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
        value={value || active.id}
        onChange={(event) => void switchCompany(event.target.value)}
      >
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
