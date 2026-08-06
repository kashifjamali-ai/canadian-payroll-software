"use client";

import { useTranslations } from "next-intl";
import { FormEvent, useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { useRouter } from "@/i18n/navigation";

export default function MfaChallengePage() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const response = await fetch("/api/auth/mfa/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("mfaInvalid"));
      return;
    }
    router.push(data.needsCompany ? "/onboarding/company" : "/dashboard");
    router.refresh();
  }

  return (
    <AuthCard title={t("mfaTitle")} subtitle={t("mfaSubtitle")}>
      <form className="stack" onSubmit={onSubmit}>
        <label>
          {t("mfaCode")}
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            required
          />
        </label>
        {error ? <p className="field-error">{error}</p> : null}
        <button type="submit" className="button-primary">
          {t("mfaConfirm")}
        </button>
      </form>
    </AuthCard>
  );
}
