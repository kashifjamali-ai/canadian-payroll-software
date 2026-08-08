"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox } from "@/components/ui/checkbox";
import { PageHeader } from "@/components/shell/page-header";
import { apiFetch } from "@/lib/auth/fetch";

type ContractorOption = {
  id: string;
  legalName: string;
  contractorNumber: string;
  status?: string;
};

type PaymentRow = {
  id: string;
  receiptNumber?: string | null;
  paidOn: string;
  amount: number;
  description: string | null;
  taxYear: number;
  contractorId: string;
  contractorName: string;
  contractorNumber: string;
};

export function ContractorPaymentsClient({ locale }: { locale: string }) {
  const t = useTranslations("contractors");
  const searchParams = useSearchParams();
  const [contractors, setContractors] = useState<ContractorOption[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [contractorId, setContractorId] = useState("");
  const [taxYear, setTaxYear] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [batchOpen, setBatchOpen] = useState(
    () => searchParams.get("batch") === "1" || searchParams.get("batch") === "true",
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [batchDescription, setBatchDescription] = useState("");
  const [savingBatch, setSavingBatch] = useState(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/contractors")
      .then((r) => r.json())
      .then((data) => setContractors(data.contractors || []))
      .catch(() => setContractors([]));
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (contractorId) params.set("contractorId", contractorId);
    if (taxYear) params.set("taxYear", taxYear);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    fetch(`/api/contractors/payments?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => setPayments(data.payments || []))
      .finally(() => setLoading(false));
  }, [contractorId, taxYear, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const money = (n: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);

  const years = Array.from(
    new Set(payments.map((p) => p.taxYear).concat(new Date().getFullYear())),
  ).sort((a, b) => b - a);

  const activeContractors = useMemo(
    () => contractors.filter((c) => !c.status || c.status === "ACTIVE"),
    [contractors],
  );

  function toggleContractor(id: string, on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function saveBatch() {
    const rows = [...selected]
      .map((id) => ({
        contractorId: id,
        amount: Number(amounts[id] || 0),
      }))
      .filter((r) => r.amount > 0);
    if (rows.length === 0) {
      setBatchMessage(t("batchAmountRequired"));
      return;
    }
    setSavingBatch(true);
    setBatchMessage(null);
    const res = await apiFetch("/api/contractors/payments/batch", {
      method: "POST",
      body: JSON.stringify({
        paidOn: new Date().toISOString(),
        description: batchDescription.trim() || null,
        payments: rows.map((r) => ({
          contractorId: r.contractorId,
          amount: r.amount,
        })),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSavingBatch(false);
    if (!res.ok) {
      setBatchMessage(data.error || t("batchFailed"));
      return;
    }
    setBatchMessage(t("batchSaved", { count: data.count || rows.length }));
    setSelected(new Set());
    setAmounts({});
    setBatchDescription("");
    setBatchOpen(false);
    load();
  }

  return (
    <div className="stack">
      <PageHeader
        title={t("companyPaymentsTitle")}
        subtitle={t("companyPaymentsSubtitle")}
        actions={
          <div className="inline-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={() => {
                setBatchOpen((v) => !v);
                setBatchMessage(null);
              }}
            >
              {batchOpen ? t("cancelBatch") : t("batchPayTitle")}
            </button>
            <Link href="/contractors" className="button-secondary">
              {t("backToList")}
            </Link>
          </div>
        }
      />

      {batchMessage ? <p className="form-message">{batchMessage}</p> : null}

      {batchOpen ? (
        <section className="card stack">
          <h2>{t("batchPayTitle")}</h2>
          <p className="muted">{t("batchPayHelp")}</p>
          <label>
            {t("description")}
            <input
              value={batchDescription}
              onChange={(e) => setBatchDescription(e.target.value)}
              maxLength={200}
              placeholder={t("batchDescriptionPlaceholder")}
            />
          </label>
          <div className="table-wrap">
            <table className="data-table data-table-compact">
              <thead>
                <tr>
                  <th>{t("batchSelect")}</th>
                  <th>{t("colName")}</th>
                  <th>{t("amount")}</th>
                </tr>
              </thead>
              <tbody>
                {activeContractors.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Checkbox
                        checked={selected.has(c.id)}
                        onChange={(e) => toggleContractor(c.id, e.target.checked)}
                        aria-label={c.legalName}
                      />
                    </td>
                    <td>
                      <strong>{c.legalName}</strong>
                      <div className="muted" style={{ fontSize: "0.85em" }}>
                        {c.contractorNumber}
                      </div>
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={!selected.has(c.id)}
                        value={amounts[c.id] ?? ""}
                        onChange={(e) =>
                          setAmounts((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        aria-label={`${c.legalName} ${t("amount")}`}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="wizard-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={savingBatch}
              onClick={() => setBatchOpen(false)}
            >
              {t("cancelBatch")}
            </button>
            <button
              type="button"
              className="button-primary"
              disabled={savingBatch || selected.size === 0}
              onClick={() => void saveBatch()}
            >
              {t("batchSave")}
            </button>
          </div>
        </section>
      ) : null}

      <section className="card stack">
        <div className="form-grid form-grid-compact form-grid-dense">
          <label>
            {t("filterContractor")}
            <select value={contractorId} onChange={(e) => setContractorId(e.target.value)}>
              <option value="">{t("filterAllContractors")}</option>
              {contractors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.legalName} ({c.contractorNumber})
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("taxYear")}
            <select value={taxYear} onChange={(e) => setTaxYear(e.target.value)}>
              <option value="">{t("filterAllYears")}</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("filterFrom")}
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            {t("filterTo")}
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
      </section>

      <section className="card stack">
        <h2>{t("companyPaymentsTitle")}</h2>
        {loading ? (
          <p className="muted">{t("loading")}</p>
        ) : payments.length === 0 ? (
          <EmptyState title={t("noPayments")} description={t("companyPaymentsEmpty")} />
        ) : (
          <div className="table-wrap">
            <table className="data-table data-table-compact">
              <thead>
                <tr>
                  <th>{t("paidOn")}</th>
                  <th>{t("colName")}</th>
                  <th>{t("receiptNumber")}</th>
                  <th>{t("amount")}</th>
                  <th>{t("description")}</th>
                  <th>{t("taxYear")}</th>
                  <th>{t("colActions")}</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{new Date(p.paidOn).toLocaleDateString(locale)}</td>
                    <td>
                      <strong>{p.contractorName}</strong>
                      <div className="muted" style={{ fontSize: "0.85em" }}>
                        {p.contractorNumber}
                      </div>
                    </td>
                    <td>{p.receiptNumber || "—"}</td>
                    <td className="payment-history-amount-cell">{money(p.amount)}</td>
                    <td>{p.description || "—"}</td>
                    <td>{p.taxYear}</td>
                    <td>
                      <Link
                        href={`/contractors/payments/${p.id}`}
                        className="button-secondary button-compact"
                      >
                        {t("viewReceipt")}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted field-hint">{t("t4aDataNote")}</p>
      </section>
    </div>
  );
}
