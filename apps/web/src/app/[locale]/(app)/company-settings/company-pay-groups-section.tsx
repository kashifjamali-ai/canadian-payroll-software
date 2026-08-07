"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/auth/fetch";
import { PAYROLL_FREQUENCIES } from "@/lib/payroll-options";

type PayGroupRow = {
  id: string;
  name: string;
  frequency: string;
  employeeCount: number;
};

export function CompanyPayGroupsSection({ onSaved }: { onSaved: () => void }) {
  const t = useTranslations("company");
  const tOptions = useTranslations("options");
  const [groups, setGroups] = useState<PayGroupRow[]>([]);
  const [name, setName] = useState("");
  const [frequency, setFrequency] = useState("BIWEEKLY");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetch("/api/pay-groups")
      .then((r) => r.json())
      .then((data) => setGroups(data.payGroups || []))
      .catch(() => setGroups([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function addGroup(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const res = await apiFetch("/api/pay-groups", {
      method: "POST",
      body: JSON.stringify({ name, frequency }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || t("saveFailed"));
      return;
    }
    setName("");
    onSaved();
    load();
  }

  async function removeGroup(id: string) {
    setBusy(true);
    setError(null);
    const res = await apiFetch(`/api/pay-groups/${id}`, {
      method: "DELETE",
      body: "{}",
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || t("saveFailed"));
      return;
    }
    onSaved();
    load();
  }

  function freqLabel(value: string) {
    const found = PAYROLL_FREQUENCIES.find((f) => f.value === value);
    return found ? tOptions(found.labelKey) : value;
  }

  return (
    <div className="settings-compact stack">
      <section className="card stack settings-compact-card">
        <h2>{t("tabs.payGroups")}</h2>
        <p className="muted">{t("payGroupsHelp")}</p>

        {groups.length === 0 ? (
          <p className="muted">{t("payGroupsEmpty")}</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table data-table-compact">
              <thead>
                <tr>
                  <th>{t("payGroupName")}</th>
                  <th>{t("payGroupFrequency")}</th>
                  <th>{t("payGroupEmployees")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.id}>
                    <td>{g.name}</td>
                    <td>{freqLabel(g.frequency)}</td>
                    <td>{g.employeeCount}</td>
                    <td className="table-actions">
                      <button
                        type="button"
                        className="button-link"
                        disabled={busy}
                        onClick={() => void removeGroup(g.id)}
                      >
                        {t("payGroupDelete")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <form className="permissions-invite-form" onSubmit={(e) => void addGroup(e)}>
          <label>
            {t("payGroupName")}
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            {t("payGroupFrequency")}
            <select value={frequency} onChange={(e) => setFrequency(e.target.value)}>
              {PAYROLL_FREQUENCIES.map((o) => (
                <option key={o.value} value={o.value}>
                  {tOptions(o.labelKey)}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="button-primary" disabled={busy}>
            {t("payGroupAdd")}
          </button>
        </form>

        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}
      </section>
    </div>
  );
}
