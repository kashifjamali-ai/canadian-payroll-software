"use client";

import { useTranslations } from "next-intl";
import { FormEvent, useEffect, useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";

export default function OnboardingPage() {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState<"EMPLOYER" | "ACCOUNTING_FIRM">("EMPLOYER");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.organization) {
          router.replace(
            data.mode === "ACCOUNTING_FIRM" ? "/clients" : "/onboarding/company",
          );
          return;
        }
        if (data.user?.accountTypeIntent === "ACCOUNTING_FIRM") {
          setType("ACCOUNTING_FIRM");
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const response = await apiFetch("/api/organizations", {
      method: "POST",
      body: JSON.stringify({ name, type }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("createFailed"));
      return;
    }
    router.push(type === "ACCOUNTING_FIRM" ? "/clients" : "/onboarding/company");
    router.refresh();
  }

  if (loading) return null;

  return (
    <AuthCard title={t("title")} subtitle={t("subtitle")}>
      <form className="stack" onSubmit={onSubmit}>
        <label>
          {t("orgName")}
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label>
          {t("orgType")}
          <select
            value={type}
            onChange={(e) => setType(e.target.value as typeof type)}
          >
            <option value="EMPLOYER">{t("typeEmployer")}</option>
            <option value="ACCOUNTING_FIRM">{t("typeAccountant")}</option>
          </select>
        </label>
        {error ? <p className="field-error">{error}</p> : null}
        <button type="submit" className="button-primary">
          {t("continue")}
        </button>
      </form>
    </AuthCard>
  );
}
