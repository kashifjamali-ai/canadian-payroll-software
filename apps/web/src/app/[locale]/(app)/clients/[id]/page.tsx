"use client";

import { useTranslations } from "next-intl";
import { FormEvent, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiFetch } from "@/lib/auth/fetch";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge, toneForCompanyStatus } from "@/components/shell/status-badge";

type ClientDetail = {
  id: string;
  legalName: string;
  operatingName: string | null;
  provinceCode: string;
  clientStatus: string;
  status: string;
  tags: string[];
  notes: Array<{ id: string; body: string; createdAt: string; author: string }>;
};

const CLIENT_STATUSES = ["PROSPECT", "ONBOARDING", "ACTIVE", "INACTIVE", "ARCHIVED"] as const;

export default function ClientDetailPage() {
  const t = useTranslations("clients");
  const tOptions = useTranslations("options");
  const params = useParams<{ id: string }>();
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [tagsInput, setTagsInput] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("PROSPECT");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const response = await fetch(`/api/clients/${params.id}`);
    const data = await response.json();
    if (response.ok) {
      setClient(data.client);
      setTagsInput((data.client.tags || []).join(", "));
      setStatus(data.client.clientStatus);
    }
  }

  useEffect(() => {
    load();
  }, [params.id]);

  async function saveMeta(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const tags = tagsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const response = await apiFetch(`/api/clients/${params.id}`, {
      method: "PATCH",
      body: JSON.stringify({ clientStatus: status, tags }),
    });
    if (!response.ok) {
      const data = await response.json();
      setError(data.error || t("updateFailed"));
      return;
    }
    load();
  }

  async function addNote(event: FormEvent) {
    event.preventDefault();
    await apiFetch(`/api/clients/${params.id}/notes`, {
      method: "POST",
      body: JSON.stringify({ body: note }),
    });
    setNote("");
    load();
  }

  async function enterWorkspace() {
    if (!client) return;
    const response = await apiFetch("/api/companies/switch", {
      method: "POST",
      body: JSON.stringify({ companyId: client.id }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error || t("updateFailed"));
      return;
    }
    window.location.href = "/dashboard";
  }

  if (!client) return null;

  return (
    <div className="stack">
      <PageHeader
        title={client.legalName}
        subtitle={client.operatingName || client.provinceCode}
        actions={
          <button type="button" className="button-primary" onClick={() => void enterWorkspace()}>
            {t("enterWorkspace")}
          </button>
        }
      />

      <div className="settings-grid">
        <section className="card stack">
          <StatusBadge
            label={tOptions(`companyStatus.${client.clientStatus}`)}
            tone={toneForCompanyStatus(client.clientStatus)}
          />
          <p className="muted">{client.provinceCode}</p>
          <form className="stack" onSubmit={saveMeta}>
            <label>
              {t("status")}
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                {CLIENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {tOptions(`companyStatus.${s}`)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("tags")}
              <input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} />
            </label>
            {error ? <p className="field-error">{error}</p> : null}
            <button type="submit" className="button-primary">
              {t("save")}
            </button>
          </form>
        </section>

        <section className="card stack">
          <h2>{t("notes")}</h2>
          <form className="stack" onSubmit={addNote}>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} required />
            <button type="submit" className="button-secondary">
              {t("addNote")}
            </button>
          </form>
          <div className="stack">
            {client.notes.map((n) => (
              <div key={n.id} className="stat">
                <p>{n.body}</p>
                <p className="muted">
                  {n.author} · {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
