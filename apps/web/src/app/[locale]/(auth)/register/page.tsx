"use client";

import { useLocale, useTranslations } from "next-intl";
import { FormEvent, useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch, ensureCsrfCookie } from "@/lib/auth/fetch";

export default function RegisterPage() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
    accountType: "EMPLOYER" as "EMPLOYER" | "ACCOUNTING_FIRM",
  });
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    await ensureCsrfCookie();
    const response = await apiFetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ ...form, locale }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("registerFailed"));
      return;
    }
    setMessage(t("registerSuccess"));
    router.push("/verify-email?pending=1");
  }

  return (
    <AuthCard title={t("registerTitle")} subtitle={t("registerSubtitle")}>
      <form className="stack" onSubmit={onSubmit}>
        <label>
          {t("firstName")}
          <input
            value={form.firstName}
            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            required
          />
        </label>
        <label>
          {t("lastName")}
          <input
            value={form.lastName}
            onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            required
          />
        </label>
        <label>
          {t("email")}
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
            autoComplete="email"
          />
        </label>
        <label>
          {t("accountType")}
          <select
            value={form.accountType}
            onChange={(e) =>
              setForm({
                ...form,
                accountType: e.target.value as "EMPLOYER" | "ACCOUNTING_FIRM",
              })
            }
          >
            <option value="EMPLOYER">{t("accountTypeEmployer")}</option>
            <option value="ACCOUNTING_FIRM">{t("accountTypeAccountant")}</option>
          </select>
        </label>
        <label>
          {t("password")}
          <input
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
            autoComplete="new-password"
          />
        </label>
        <label>
          {t("confirmPassword")}
          <input
            type="password"
            value={form.confirmPassword}
            onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
            required
            autoComplete="new-password"
          />
        </label>
        <p className="muted">{t("passwordHintStrong")}</p>
        {error ? <p className="field-error">{error}</p> : null}
        {message ? <p className="badge ok">{message}</p> : null}
        <button type="submit" className="button-primary">
          {t("createAccount")}
        </button>
      </form>
      <div className="auth-links">
        <Link href="/login">{t("haveAccount")}</Link>
      </div>
    </AuthCard>
  );
}
