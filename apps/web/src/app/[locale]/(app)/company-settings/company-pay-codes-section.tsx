"use client";

import { useTranslations } from "next-intl";
import { FormEvent, useEffect, useState } from "react";
import { apiFetch } from "@/lib/auth/fetch";
import {
  type PayCodeCatalog,
  type PayCodeDef,
  type PayCodeKind,
  mergePayCodeCatalog,
} from "@/lib/payroll/pay-codes";

const KIND_KEYS: { kind: PayCodeKind; catalogKey: keyof PayCodeCatalog; titleKey: string }[] = [
  { kind: "INCOME", catalogKey: "income", titleKey: "payCodesIncome" },
  { kind: "DEDUCTION", catalogKey: "deduction", titleKey: "payCodesDeductions" },
  { kind: "BENEFIT", catalogKey: "benefit", titleKey: "payCodesBenefits" },
];

function slugCode(label: string, kind: PayCodeKind, existing: PayCodeDef[]) {
  const base = label
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 24);
  const prefix = kind === "INCOME" ? "CUSTOM" : kind === "DEDUCTION" ? "DED" : "BEN";
  let code = base || `${prefix}_TYPE`;
  if (existing.some((c) => c.code === code)) {
    let n = 2;
    while (existing.some((c) => c.code === `${code}_${n}`)) n += 1;
    code = `${code}_${n}`;
  }
  return code;
}

export function CompanyPayCodesSection({
  initialCatalog,
  onSaved,
}: {
  initialCatalog: unknown;
  onSaved: () => void;
}) {
  const t = useTranslations("company");
  const tCommon = useTranslations("common");
  const [catalog, setCatalog] = useState<PayCodeCatalog>(() => mergePayCodeCatalog(initialCatalog));
  const [newLabel, setNewLabel] = useState("");
  const [newKind, setNewKind] = useState<PayCodeKind>("INCOME");
  const [newCpp, setNewCpp] = useState(true);
  const [newEi, setNewEi] = useState(true);
  const [newTax, setNewTax] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    setCatalog(mergePayCodeCatalog(initialCatalog));
  }, [initialCatalog]);

  function updateCode(kind: keyof PayCodeCatalog, code: string, patch: Partial<PayCodeDef>) {
    setCatalog((prev) => ({
      ...prev,
      [kind]: prev[kind].map((c) => (c.code === code ? { ...c, ...patch } : c)),
    }));
  }

  function addCustom(event: FormEvent) {
    event.preventDefault();
    const label = newLabel.trim();
    if (!label) return;
    const key = KIND_KEYS.find((k) => k.kind === newKind)!.catalogKey;
    const code = slugCode(label, newKind, catalog[key]);
    setCatalog((prev) => ({
      ...prev,
      [key]: [
        ...prev[key],
        {
          code,
          label,
          kind: newKind,
          system: false,
          archived: false,
          cppApplicable: newKind !== "DEDUCTION" ? newCpp : false,
          eiApplicable: newKind === "INCOME" ? newEi : false,
          taxApplicable: newKind === "INCOME" ? newTax : false,
        },
      ],
    }));
    setNewLabel("");
    setNewCpp(true);
    setNewEi(true);
    setNewTax(true);
  }

  async function saveCatalog(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const response = await apiFetch("/api/companies/current", {
      method: "PATCH",
      body: JSON.stringify({ payCodeCatalog: catalog }),
    });
    setSaving(false);
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error || t("saveFailed"));
      return;
    }
    onSaved();
  }

  return (
    <div className="stack settings-compact">
      <section className="card stack settings-compact-card">
        <h2>{t("tabs.payrollConfig")}</h2>
        <p className="muted">{t("payCodesNote")}</p>

        {KIND_KEYS.map(({ kind, catalogKey, titleKey }) => {
          const rows = catalog[catalogKey].filter((c) => showArchived || !c.archived);
          const showStatutory = kind !== "DEDUCTION";
          return (
            <div key={kind} className="stack">
              <h3>{t(titleKey)}</h3>
              <div className="table-wrap">
                <table className="data-table data-table-compact">
                  <thead>
                    <tr>
                      <th>{t("payCodeCode")}</th>
                      <th>{t("payCodeLabel")}</th>
                      {showStatutory ? <th>{t("payCodeCpp")}</th> : null}
                      {showStatutory ? <th>{t("payCodeEi")}</th> : null}
                      {showStatutory ? <th>{t("payCodeTax")}</th> : null}
                      <th>{t("payCodeStatus")}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.code}>
                        <td>
                          <code>{row.code}</code>
                        </td>
                        <td>
                          <input
                            value={row.label}
                            onChange={(e) =>
                              updateCode(catalogKey, row.code, { label: e.target.value })
                            }
                            aria-label={t("payCodeLabel")}
                          />
                        </td>
                        {showStatutory ? (
                          <td>
                            <label className="checkbox-inline">
                              <input
                                type="checkbox"
                                checked={row.cppApplicable !== false}
                                onChange={(e) =>
                                  updateCode(catalogKey, row.code, {
                                    cppApplicable: e.target.checked,
                                  })
                                }
                                aria-label={t("payCodeCpp")}
                              />
                              {t("payCodeCppShort")}
                            </label>
                          </td>
                        ) : null}
                        {showStatutory ? (
                          <td>
                            <label className="checkbox-inline">
                              <input
                                type="checkbox"
                                checked={Boolean(row.eiApplicable)}
                                onChange={(e) =>
                                  updateCode(catalogKey, row.code, {
                                    eiApplicable: e.target.checked,
                                  })
                                }
                                aria-label={t("payCodeEi")}
                              />
                              {t("payCodeEiShort")}
                            </label>
                          </td>
                        ) : null}
                        {showStatutory ? (
                          <td>
                            <label className="checkbox-inline">
                              <input
                                type="checkbox"
                                checked={row.taxApplicable !== false}
                                onChange={(e) =>
                                  updateCode(catalogKey, row.code, {
                                    taxApplicable: e.target.checked,
                                  })
                                }
                                aria-label={t("payCodeTax")}
                              />
                              {t("payCodeTaxShort")}
                            </label>
                          </td>
                        ) : null}
                        <td>
                          {row.archived ? (
                            <span className="badge neutral">{t("payCodeArchived")}</span>
                          ) : row.system ? (
                            <span className="badge info">{t("payCodeSystem")}</span>
                          ) : (
                            <span className="badge ok">{t("payCodeCustom")}</span>
                          )}
                        </td>
                        <td className="table-actions">
                          {row.archived ? (
                            <button
                              type="button"
                              className="button-link"
                              onClick={() =>
                                updateCode(catalogKey, row.code, { archived: false })
                              }
                            >
                              {t("payCodeRestore")}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="button-link"
                              onClick={() =>
                                updateCode(catalogKey, row.code, { archived: true })
                              }
                            >
                              {t("payCodeArchive")}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          {t("payCodeShowArchived")}
        </label>

        <form className="stack" onSubmit={addCustom}>
          <h3>{t("payCodeAddCustom")}</h3>
          <div className="form-grid form-grid-compact">
            <label>
              {t("payCodeLabel")}
              <input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                required
              />
            </label>
            <label>
              {t("payCodeKind")}
              <select
                value={newKind}
                onChange={(e) => {
                  const kind = e.target.value as PayCodeKind;
                  setNewKind(kind);
                  setNewCpp(kind !== "DEDUCTION");
                  setNewEi(kind === "INCOME");
                  setNewTax(kind === "INCOME");
                }}
              >
                <option value="INCOME">{t("payCodesIncome")}</option>
                <option value="DEDUCTION">{t("payCodesDeductions")}</option>
                <option value="BENEFIT">{t("payCodesBenefits")}</option>
              </select>
            </label>
          </div>
          {newKind !== "DEDUCTION" ? (
            <div className="inline-actions">
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={newCpp}
                  onChange={(e) => setNewCpp(e.target.checked)}
                />
                {t("payCodeCpp")}
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={newEi}
                  onChange={(e) => setNewEi(e.target.checked)}
                />
                {t("payCodeEi")}
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={newTax}
                  onChange={(e) => setNewTax(e.target.checked)}
                />
                {t("payCodeTax")}
              </label>
            </div>
          ) : null}
          <button type="submit" className="button-secondary">
            {t("payCodeAdd")}
          </button>
        </form>

        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}

        <form onSubmit={(e) => void saveCatalog(e)}>
          <button type="submit" className="button-primary" disabled={saving}>
            {saving ? tCommon("loading") : t("save")}
          </button>
        </form>
      </section>
    </div>
  );
}
