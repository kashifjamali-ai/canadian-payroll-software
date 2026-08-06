"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch, ensureCsrfCookie } from "@/lib/auth/fetch";

export function ResetPasswordClient() {
  const t = useTranslations("auth");
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    await ensureCsrfCookie();
    const response = await apiFetch("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password, confirmPassword }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("resetFailed"));
      return;
    }
    router.push("/login");
  }

  return (
    <AuthCard title={t("resetTitle")} subtitle={t("resetSubtitle")}>
      <form className="stack" onSubmit={onSubmit}>
        <label>
          {t("newPassword")}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
          />
        </label>
        <label>
          {t("confirmPassword")}
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            autoComplete="new-password"
          />
        </label>
        <p className="muted">{t("passwordHintStrong")}</p>
        {error ? <p className="field-error">{error}</p> : null}
        <button type="submit" className="button-primary" disabled={!token}>
          {t("savePassword")}
        </button>
      </form>
      <div className="auth-links">
        <Link href="/login">{t("backToLogin")}</Link>
      </div>
    </AuthCard>
  );
}
