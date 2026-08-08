"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shell/page-header";

type ContractorOption = {
  id: string;
  legalName: string;
  contractorNumber: string;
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
  const [contractors, setContractors] = useState<ContractorOption[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [contractorId, setContractorId] = useState("");
  const [taxYear, setTaxYear] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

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

  return (
    <div className="stack">
      <PageHeader
        title={t("companyPaymentsTitle")}
        subtitle={t("companyPaymentsSubtitle")}
        actions={
          <Link href="/contractors" className="button-secondary">
            {t("backToList")}
          </Link>
        }
      />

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
