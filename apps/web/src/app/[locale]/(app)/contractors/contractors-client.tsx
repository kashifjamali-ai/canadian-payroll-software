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

type WizardForm = {
  legalName: string;
  operatingName: string;
  email: string;
  phone: string;
  addressLine1: string;
  city: string;
  provinceCode: string;
  postalCode: string;
  businessNumber: string;
  sinLast3: string;
  gstHstRegistered: boolean;
  gstHstNumber: string;
  rateUnit: string;
  defaultRate: string;
  paymentTerms: string;
};

const EMPTY_FORM: WizardForm = {
  legalName: "",
  operatingName: "",
  email: "",
  phone: "",
  addressLine1: "",
  city: "",
  provinceCode: "SK",
  postalCode: "",
  businessNumber: "",
  sinLast3: "",
  gstHstRegistered: false,
  gstHstNumber: "",
  rateUnit: "FIXED_FEE",
  defaultRate: "",
  paymentTerms: "NET_30",
};

const WIZARD_STEPS = ["info", "tax", "payment", "review"] as const;

export function ContractorsClient({ locale }: { locale: string }) {
  const t = useTranslations("contractors");
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<WizardForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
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

  function setField<K extends keyof WizardForm>(key: K, value: WizardForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function openWizard() {
    setForm(EMPTY_FORM);
    setStep(0);
    setWizardOpen(true);
    setMessage(null);
  }

  function closeWizard() {
    setWizardOpen(false);
    setStep(0);
    setForm(EMPTY_FORM);
  }

  function canContinue() {
    if (step === 0) return form.legalName.trim().length > 0;
    if (step === 1) {
      if (form.gstHstRegistered && !form.gstHstNumber.trim()) return false;
      return true;
    }
    return true;
  }

  async function saveContractor() {
    setSaving(true);
    setMessage(null);
    const res = await apiFetch("/api/contractors", {
      method: "POST",
      body: JSON.stringify({
        legalName: form.legalName.trim(),
        operatingName: form.operatingName.trim() || null,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        addressLine1: form.addressLine1.trim() || null,
        city: form.city.trim() || null,
        provinceCode: form.provinceCode || null,
        postalCode: form.postalCode.trim() || null,
        businessNumber: form.businessNumber.trim() || null,
        sinLast3: form.sinLast3.trim() || null,
        gstHstRegistered: form.gstHstRegistered,
        gstHstNumber: form.gstHstRegistered ? form.gstHstNumber.trim() || null : null,
        rateUnit: form.rateUnit || null,
        defaultRate: form.defaultRate ? Number(form.defaultRate) : null,
        paymentTerms: form.paymentTerms || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setMessage(data.error || t("createFailed"));
      return;
    }
    setMessage(t("created"));
    closeWizard();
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

  const stepKey = WIZARD_STEPS[step]!;
  const selected = contractors.find((c) => c.id === selectedId) || null;

  return (
    <div className="stack">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          !wizardOpen ? (
            <button type="button" className="button-primary" onClick={openWizard}>
              {t("addTitle")}
            </button>
          ) : null
        }
      />
      {message ? <p className="form-message">{message}</p> : null}

      {wizardOpen ? (
        <section className="card stack">
          <div className="page-header" style={{ marginBottom: 0 }}>
            <div>
              <h2>{t("addTitle")}</h2>
              <p className="muted">
                {t("stepOf", { current: step + 1, total: WIZARD_STEPS.length })}: {t(`steps.${stepKey}`)}
              </p>
            </div>
            <button type="button" className="button-link" onClick={closeWizard}>
              {t("cancelWizard")}
            </button>
          </div>
          <div className="wizard-progress" aria-hidden>
            <div
              className="wizard-progress-fill"
              style={{ width: `${((step + 1) / WIZARD_STEPS.length) * 100}%` }}
            />
          </div>

          {step === 0 ? (
            <div className="form-grid form-grid-compact">
              <label>
                {t("legalName")}
                <input
                  value={form.legalName}
                  onChange={(e) => setField("legalName", e.target.value)}
                  required
                />
              </label>
              <label>
                {t("contactName")}
                <input
                  value={form.operatingName}
                  onChange={(e) => setField("operatingName", e.target.value)}
                />
              </label>
              <label>
                {t("email")}
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setField("email", e.target.value)}
                />
              </label>
              <label>
                {t("phone")}
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setField("phone", e.target.value)}
                />
              </label>
              <label className="form-grid-full">
                {t("addressLine1")}
                <input
                  value={form.addressLine1}
                  onChange={(e) => setField("addressLine1", e.target.value)}
                />
              </label>
              <label>
                {t("city")}
                <input value={form.city} onChange={(e) => setField("city", e.target.value)} />
              </label>
              <label>
                {t("province")}
                <select
                  value={form.provinceCode}
                  onChange={(e) => setField("provinceCode", e.target.value)}
                >
                  {PROVINCES.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("postalCode")}
                <input
                  value={form.postalCode}
                  onChange={(e) => setField("postalCode", e.target.value)}
                />
              </label>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="form-grid form-grid-compact">
              <label>
                {t("businessNumber")}
                <input
                  value={form.businessNumber}
                  onChange={(e) => setField("businessNumber", e.target.value)}
                  placeholder={t("businessNumberHint")}
                />
              </label>
              <label>
                {t("sinLast3")}
                <input
                  value={form.sinLast3}
                  onChange={(e) => setField("sinLast3", e.target.value.slice(0, 3))}
                  placeholder={t("sinLast3Hint")}
                  maxLength={3}
                />
              </label>
              <label className="form-grid-full checkbox-label">
                <input
                  type="checkbox"
                  checked={form.gstHstRegistered}
                  onChange={(e) => setField("gstHstRegistered", e.target.checked)}
                />
                <span>{t("gstHstRegistered")}</span>
              </label>
              {form.gstHstRegistered ? (
                <label>
                  {t("gstHstNumber")}
                  <input
                    value={form.gstHstNumber}
                    onChange={(e) => setField("gstHstNumber", e.target.value)}
                  />
                </label>
              ) : null}
            </div>
          ) : null}

          {step === 2 ? (
            <div className="form-grid form-grid-compact">
              <label>
                {t("rateUnit")}
                <select
                  value={form.rateUnit}
                  onChange={(e) => setField("rateUnit", e.target.value)}
                >
                  <option value="FIXED_FEE">{t("rateFixed")}</option>
                  <option value="HOURLY">{t("rateHourly")}</option>
                  <option value="PER_PROJECT">{t("ratePerProject")}</option>
                  <option value="PER_MILE">{t("ratePerMile")}</option>
                </select>
              </label>
              <label>
                {t("defaultRate")}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.defaultRate}
                  onChange={(e) => setField("defaultRate", e.target.value)}
                />
              </label>
              <label>
                {t("paymentTerms")}
                <select
                  value={form.paymentTerms}
                  onChange={(e) => setField("paymentTerms", e.target.value)}
                >
                  <option value="NET_30">{t("termsNet30")}</option>
                  <option value="ON_INVOICE">{t("termsOnInvoice")}</option>
                  <option value="PER_PROJECT">{t("termsPerProject")}</option>
                </select>
              </label>
            </div>
          ) : null}

          {step === 3 ? (
            <dl className="review-dl">
              <dt>{t("legalName")}</dt>
              <dd>{form.legalName || "—"}</dd>
              <dt>{t("contactName")}</dt>
              <dd>{form.operatingName || "—"}</dd>
              <dt>{t("email")}</dt>
              <dd>{form.email || "—"}</dd>
              <dt>{t("province")}</dt>
              <dd>{form.provinceCode || "—"}</dd>
              <dt>{t("businessNumber")}</dt>
              <dd>{form.businessNumber || "—"}</dd>
              <dt>{t("gstHstRegistered")}</dt>
              <dd>
                {form.gstHstRegistered
                  ? `${t("yes")} · ${form.gstHstNumber || "—"}`
                  : t("no")}
              </dd>
              <dt>{t("rateUnit")}</dt>
              <dd>
                {t(
                  form.rateUnit === "HOURLY"
                    ? "rateHourly"
                    : form.rateUnit === "PER_PROJECT"
                      ? "ratePerProject"
                      : form.rateUnit === "PER_MILE"
                        ? "ratePerMile"
                        : "rateFixed",
                )}
                {form.defaultRate ? ` · ${money(Number(form.defaultRate))}` : ""}
              </dd>
              <dt>{t("paymentTerms")}</dt>
              <dd>{form.paymentTerms || "—"}</dd>
            </dl>
          ) : null}

          <div className="wizard-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={step === 0 || saving}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              {t("back")}
            </button>
            {step < WIZARD_STEPS.length - 1 ? (
              <button
                type="button"
                className="button-primary"
                disabled={!canContinue()}
                onClick={() => setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))}
              >
                {t("next")}
              </button>
            ) : (
              <button
                type="button"
                className="button-primary"
                disabled={saving || !canContinue()}
                onClick={() => void saveContractor()}
              >
                {t("saveContractor")}
              </button>
            )}
          </div>
        </section>
      ) : null}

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

      {selectedId && selected ? (
        <section className="card stack">
          <div className="page-header" style={{ marginBottom: 0 }}>
            <div>
              <h2>{t("paymentsTitle")}</h2>
              <p className="muted">
                {selected.legalName} · {t("paymentsHelp")}
              </p>
            </div>
            <button type="button" className="button-link" onClick={() => setSelectedId(null)}>
              {t("closePayments")}
            </button>
          </div>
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
            <div className="form-grid-full">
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
