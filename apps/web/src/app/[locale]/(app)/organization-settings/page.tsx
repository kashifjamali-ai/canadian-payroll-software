"use client";

import { useTranslations } from "next-intl";
import { FormEvent, useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";
import { PageHeader } from "@/components/shell/page-header";

type Tab = "general" | "notifications" | "security";

export default function OrganizationSettingsPage() {
  const t = useTranslations("organization");
  const tOptions = useTranslations("options");
  const [tab, setTab] = useState<Tab>("general");
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    website: "",
    type: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/organizations/current")
      .then((r) => r.json())
      .then((data) => {
        const org = data.organization;
        if (org) {
          setForm({
            name: org.name || "",
            phone: org.phone || "",
            email: org.email || "",
            website: org.website || "",
            type: org.type || "",
          });
        }
      });
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const response = await apiFetch("/api/organizations/current", {
      method: "PATCH",
      body: JSON.stringify({
        name: form.name,
        phone: form.phone || null,
        email: form.email || null,
        website: form.website || null,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("saveFailed"));
      return;
    }
    setMessage(t("saved"));
  }

  return (
    <div className="stack">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <div className="settings-tabs" role="tablist" aria-label={t("title")}>
        {(["general", "notifications", "security"] as Tab[]).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className="settings-tab"
            data-active={tab === id ? "true" : "false"}
            onClick={() => setTab(id)}
          >
            {t(`tabs.${id}`)}
          </button>
        ))}
      </div>

      {tab === "general" ? (
        <>
          <section className="card stack">
            <h2>{t("tabs.general")}</h2>
            <p>
              {t("type")}:{" "}
              <strong>
                {form.type
                  ? tOptions(`orgType.${form.type}` as "orgType.EMPLOYER" | "orgType.ACCOUNTING_FIRM")
                  : "—"}
              </strong>
            </p>
            <form className="stack" onSubmit={onSubmit}>
              <label>
                {t("name")}
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </label>
              <label>
                {t("phone")}
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </label>
              <label>
                {t("email")}
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </label>
              <label>
                {t("website")}
                <input
                  value={form.website}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                />
              </label>
              {error ? (
                <p className="field-error" role="alert">
                  {error}
                </p>
              ) : null}
              {message ? <p className="ok-text">{message}</p> : null}
              <button type="submit" className="button-primary">
                {t("save")}
              </button>
            </form>
          </section>

          <section className="card stack">
            <h2>{t("userAssignmentTitle")}</h2>
            <p className="muted">{t("userAssignmentNote")}</p>
            <Link href="/accountant-users" className="button-secondary">
              {t("manageAccountantUsers")}
            </Link>
          </section>
        </>
      ) : null}

      {tab === "notifications" ? (
        <section className="card stack">
          <h2>{t("tabs.notifications")}</h2>
          <p className="muted">{t("notificationsNote")}</p>
          <ul>
            <li>{t("notifPayrollDue")}</li>
            <li>{t("notifOverdue")}</li>
            <li>{t("notifSetup")}</li>
          </ul>
          <Link href="/notifications" className="button-secondary">
            {t("openNotifications")}
          </Link>
        </section>
      ) : null}

      {tab === "security" ? (
        <section className="card stack">
          <h2>{t("tabs.security")}</h2>
          <p className="muted">{t("securityNote")}</p>
          <div className="quick-actions">
            <Link href="/account/security" className="button-primary">
              {t("openSecurity")}
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
