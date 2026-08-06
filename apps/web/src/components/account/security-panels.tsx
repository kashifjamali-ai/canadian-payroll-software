"use client";

import { useTranslations } from "next-intl";
import { FormEvent, useEffect, useState } from "react";
import { apiFetch } from "@/lib/auth/fetch";

export function ChangePasswordPanel() {
  const t = useTranslations("security");
  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const response = await apiFetch("/api/profile/password", {
      method: "POST",
      body: JSON.stringify(form),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("passwordFailed"));
      return;
    }
    setMessage(t("passwordChanged"));
    setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
  }

  return (
    <div className="card stack">
      <h2>{t("changePassword")}</h2>
      <form className="stack" onSubmit={onSubmit}>
        <label>
          {t("currentPassword")}
          <input
            type="password"
            value={form.currentPassword}
            onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
            required
          />
        </label>
        <label>
          {t("newPassword")}
          <input
            type="password"
            value={form.newPassword}
            onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
            required
          />
        </label>
        <label>
          {t("confirmPassword")}
          <input
            type="password"
            value={form.confirmPassword}
            onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
            required
          />
        </label>
        {error ? <p className="field-error">{error}</p> : null}
        {message ? <p className="badge ok">{message}</p> : null}
        <button type="submit" className="button-primary">
          {t("updatePassword")}
        </button>
      </form>
    </div>
  );
}

export function SessionsPanel() {
  const t = useTranslations("security");
  const [sessions, setSessions] = useState<
    Array<{ id: string; createdAt: string; ipAddress: string | null; current: boolean }>
  >([]);

  async function load() {
    const response = await fetch("/api/security/sessions");
    const data = await response.json();
    setSessions(data.sessions || []);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="card stack">
      <h2>{t("sessions")}</h2>
      <div className="stack">
        {sessions.length === 0 ? <p className="muted">{t("noSessions")}</p> : null}
        {sessions.map((s) => (
          <div key={s.id} className="kv">
            <span>
              {new Date(s.createdAt).toLocaleString()} {s.ipAddress || ""}
              {s.current ? ` (${t("currentSession")})` : ""}
            </span>
            {!s.current ? (
              <button
                type="button"
                className="button-link"
                onClick={async () => {
                  await apiFetch(`/api/security/sessions/${s.id}`, { method: "DELETE" });
                  load();
                }}
              >
                {t("revoke")}
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoginActivityPanel() {
  const t = useTranslations("security");
  const [items, setItems] = useState<
    Array<{ id: string; success: boolean; createdAt: string; ipAddress: string | null }>
  >([]);

  useEffect(() => {
    fetch("/api/security/login-activity")
      .then((r) => r.json())
      .then((data) => setItems(data.items || []));
  }, []);

  return (
    <div className="card stack">
      <h2>{t("loginActivity")}</h2>
      <div className="stack">
        {items.length === 0 ? <p className="muted">{t("noLoginActivity")}</p> : null}
        {items.map((item) => (
          <div key={item.id} className="kv">
            <span className={item.success ? "badge ok" : "badge danger"}>
              {item.success ? t("success") : t("failed")}
            </span>
            <span>
              {new Date(item.createdAt).toLocaleString()} {item.ipAddress || ""}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
