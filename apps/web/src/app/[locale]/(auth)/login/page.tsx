"use client";

import { useLocale, useTranslations } from "next-intl";
import { FormEvent, useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch, ensureCsrfCookie } from "@/lib/auth/fetch";

export default function LoginPage() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    await ensureCsrfCookie();
    const response = await apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("loginFailed"));
      return;
    }
    if (data.mfaRequired) {
      router.push("/mfa");
      return;
    }
    if (data.needsOnboarding) {
      router.push("/onboarding");
      return;
    }
    if (data.needsCompany) {
      router.push(
        data.accountTypeIntent === "ACCOUNTING_FIRM"
          ? "/clients"
          : "/onboarding/company",
      );
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthCard title={t("loginTitle")} subtitle={t("loginSubtitle")}>
      <form className="stack" onSubmit={onSubmit}>
        <label>
          {t("email")}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </label>
        <label>
          {t("password")}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </label>
        {error ? <p className="field-error">{error}</p> : null}
        <button type="submit" className="button-primary">
          {t("login")}
        </button>
      </form>
      <div className="auth-links">
        <Link href="/register">{t("createAccount")}</Link>
        <Link href="/forgot-password">{t("forgotPassword")}</Link>
      </div>
      <p className="muted">{t("localeHint", { locale })}</p>
    </AuthCard>
  );
}
