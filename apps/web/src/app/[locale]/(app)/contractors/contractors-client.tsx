"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge } from "@/components/shell/status-badge";
import { apiFetch } from "@/lib/auth/fetch";
import { PROVINCES } from "@/lib/provinces";

type Contractor = {
  id: string;
  contractorNumber: string;
  legalName: string;
  operatingName: string | null;
  email: string | null;
  businessNumber: string | null;
  paymentTerms: string | null;
  defaultRate: number | null;
  rateUnit: string | null;
  status: string;
};

type Payment = {
  id: string;
  paidOn: string;
  amount: number;
  description: string | null;
  invoiceRef: string | null;
  taxYear: number;
};

export function ContractorsClient({ locale }: { locale: string }) {
  const t = useTranslations("contractors");
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [legalName, setLegalName] = useState("");
  const [businessNumber, setBusinessNumber] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("NET_30");
  const [provinceCode, setProvinceCode] = useState("SK");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [payAmount, setPayAmount] = useState("");
  const [payDesc, setPayDesc] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    fetch("/api/contractors")
      .then((r) => r.json())
      .then((data) => setContractors(data.contractors || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!selectedId) {
      setPayments([]);
      return;
    }
    fetch(`/api/contractors/${selectedId}/payments`)
      .then((r) => r.json())
      .then((data) => setPayments(data.payments || []));
  }, [selectedId]);

  async function createContractor(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const res = await apiFetch("/api/contractors", {
      method: "POST",
      body: JSON.stringify({
        legalName,
        businessNumber: businessNumber || null,
        paymentTerms,
        provinceCode,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage(data.error || t("createFailed"));
      return;
    }
    setLegalName("");
    setBusinessNumber("");
    setMessage(t("created"));
    load();
  }

  async function addPayment(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setMessage(null);
    const res = await apiFetch(`/api/contractors/${selectedId}/payments`, {
      method: "POST",
      body: JSON.stringify({
        paidOn: new Date().toISOString(),
        amount: Number(payAmount),
        description: payDesc || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage(data.error || t("paymentFailed"));
      return;
    }
    setPayAmount("");
    setPayDesc("");
    setMessage(t("paymentSaved"));
    setPayments((prev) => [data.payment, ...prev]);
  }

  const money = (n: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);

  return (
    <div className="stack">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {message ? <p className="form-message">{message}</p> : null}

      <section className="card stack">
        <h2>{t("addTitle")}</h2>
        <p className="muted">{t("addHelp")}</p>
        <form className="form-grid form-grid-compact" onSubmit={createContractor}>
          <label>
            {t("legalName")}
            <input
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              required
            />
          </label>
          <label>
            {t("businessNumber")}
            <input
              value={businessNumber}
              onChange={(e) => setBusinessNumber(e.target.value)}
              placeholder={t("businessNumberHint")}
            />
          </label>
          <label>
            {t("paymentTerms")}
            <select value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)}>
              <option value="NET_30">{t("termsNet30")}</option>
              <option value="ON_INVOICE">{t("termsOnInvoice")}</option>
              <option value="PER_PROJECT">{t("termsPerProject")}</option>
            </select>
          </label>
          <label>
            {t("province")}
            <select value={provinceCode} onChange={(e) => setProvinceCode(e.target.value)}>
              {PROVINCES.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <div style={{ gridColumn: "1 / -1" }}>
            <button type="submit" className="button-primary">
              {t("create")}
            </button>
          </div>
        </form>
      </section>

      <section className="card stack">
        <h2>{t("listTitle")}</h2>
        {loading ? (
          <p className="muted">{t("loading")}</p>
        ) : contractors.length === 0 ? (
          <EmptyState title={t("emptyTitle")} description={t("emptyBody")} />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("colNumber")}</th>
                  <th>{t("colName")}</th>
                  <th>{t("colBn")}</th>
                  <th>{t("colTerms")}</th>
                  <th>{t("colStatus")}</th>
                  <th>{t("colActions")}</th>
                </tr>
              </thead>
              <tbody>
                {contractors.map((c) => (
                  <tr key={c.id} data-selected={selectedId === c.id ? "true" : "false"}>
                    <td>{c.contractorNumber}</td>
                    <td>{c.legalName}</td>
                    <td>{c.businessNumber || "—"}</td>
                    <td>{c.paymentTerms || "—"}</td>
                    <td>
                      <StatusBadge
                        label={c.status}
                        tone={c.status === "ACTIVE" ? "ok" : "neutral"}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="button-link"
                        onClick={() => setSelectedId(c.id)}
                      >
                        {t("recordPayment")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedId ? (
        <section className="card stack">
          <h2>{t("paymentsTitle")}</h2>
          <p className="muted">{t("paymentsHelp")}</p>
          <form className="form-grid form-grid-compact" onSubmit={addPayment}>
            <label>
              {t("amount")}
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                required
              />
            </label>
            <label>
              {t("description")}
              <input value={payDesc} onChange={(e) => setPayDesc(e.target.value)} />
            </label>
            <div style={{ gridColumn: "1 / -1" }}>
              <button type="submit" className="button-primary">
                {t("savePayment")}
              </button>
            </div>
          </form>
          {payments.length === 0 ? (
            <p className="muted">{t("noPayments")}</p>
          ) : (
            <ul className="timeline">
              {payments.map((p) => (
                <li key={p.id} className="timeline-item">
                  <span className="timeline-dot" aria-hidden />
                  <div>
                    <strong>{money(p.amount)}</strong>
                    <p className="timeline-meta muted">
                      {new Date(p.paidOn).toLocaleDateString(locale)}
                      {p.description ? ` · ${p.description}` : ""}
                      {` · ${t("taxYear")} ${p.taxYear}`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
