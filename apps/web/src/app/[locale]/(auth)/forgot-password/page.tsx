"use client";

import { useLocale, useTranslations } from "next-intl";
import { FormEvent, useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { Link } from "@/i18n/navigation";
import { apiFetch, ensureCsrfCookie } from "@/lib/auth/fetch";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await ensureCsrfCookie();
    const response = await apiFetch("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email, locale }),
    });
    const data = await response.json();
    setMessage(data.message || t("resetRequested"));
  }

  return (
    <AuthCard title={t("forgotTitle")} subtitle={t("forgotSubtitle")}>
      <form className="stack" onSubmit={onSubmit}>
        <label>
          {t("email")}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <button type="submit" className="button-primary">
          {t("sendResetLink")}
        </button>
      </form>
      {message ? <p className="badge ok">{message}</p> : null}
      <p className="muted">{t("verifyDevHint")}</p>
      <div className="auth-links">
        <Link href="/login">{t("backToLogin")}</Link>
      </div>
    </AuthCard>
  );
}
