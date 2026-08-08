"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { Popover } from "@/components/ui/popover";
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
  phone?: string | null;
  businessNumber: string | null;
  sinLast3?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  provinceCode?: string | null;
  postalCode?: string | null;
  paymentTerms: string | null;
  defaultRate: number | null;
  rateUnit: string | null;
  gstHstRegistered?: boolean;
  gstHstNumber?: string | null;
  status: string;
};

function ContractorRowActions({
  contractor,
  onEdit,
  onStatus,
}: {
  contractor: Contractor;
  onEdit: (c: Contractor) => void;
  onStatus: (id: string, action: "activate" | "deactivate") => void;
}) {
  const t = useTranslations("contractors");
  const [open, setOpen] = useState(false);

  return (
    <div className="table-actions">
      <Link
        href={`/contractors/${contractor.id}/pay`}
        className="button-secondary button-compact"
      >
        {t("recordPayment")}
      </Link>
      <Popover
        open={open}
        onOpenChange={setOpen}
        align="end"
        role="menu"
        className="actions-menu"
        trigger={({ ref, open: isOpen, toggle }) => (
          <button
            ref={ref as RefObject<HTMLButtonElement>}
            type="button"
            className="button-secondary button-compact"
            aria-haspopup="menu"
            aria-expanded={isOpen}
            onClick={toggle}
          >
            {t("actionsMenu")}
          </button>
        )}
      >
        <button
          type="button"
          className="actions-menu-item"
          role="menuitem"
          onClick={() => {
            setOpen(false);
            onEdit(contractor);
          }}
        >
          {t("edit")}
        </button>
        {contractor.status === "ACTIVE" ? (
          <button
            type="button"
            className="actions-menu-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onStatus(contractor.id, "deactivate");
            }}
          >
            {t("deactivate")}
          </button>
        ) : (
          <button
            type="button"
            className="actions-menu-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onStatus(contractor.id, "activate");
            }}
          >
            {t("activate")}
          </button>
        )}
      </Popover>
    </div>
  );
}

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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<WizardForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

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

  function setField<K extends keyof WizardForm>(key: K, value: WizardForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function openWizard() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setStep(0);
    setWizardOpen(true);
    setMessage(null);
  }

  async function openEditWizard(contractor: Contractor) {
    setMessage(null);
    setSaving(true);
    const res = await fetch(`/api/contractors/${contractor.id}`);
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok || !data.contractor) {
      setMessage(data.error || t("notFound"));
      return;
    }
    const c = data.contractor as Contractor;
    setEditingId(c.id);
    setForm({
      legalName: c.legalName || "",
      operatingName: c.operatingName || "",
      email: c.email || "",
      phone: c.phone || "",
      addressLine1: c.addressLine1 || "",
      city: c.city || "",
      provinceCode: c.provinceCode || "SK",
      postalCode: c.postalCode || "",
      businessNumber: c.businessNumber || "",
      sinLast3: c.sinLast3 || "",
      gstHstRegistered: Boolean(c.gstHstRegistered),
      gstHstNumber: c.gstHstNumber || "",
      rateUnit: c.rateUnit || "FIXED_FEE",
      defaultRate: c.defaultRate != null ? String(c.defaultRate) : "",
      paymentTerms: c.paymentTerms || "NET_30",
    });
    setStep(0);
    setWizardOpen(true);
  }

  function closeWizard() {
    setWizardOpen(false);
    setEditingId(null);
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

  function payloadFromForm() {
    return {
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
    };
  }

  async function saveContractor() {
    setSaving(true);
    setMessage(null);
    const res = editingId
      ? await apiFetch(`/api/contractors/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payloadFromForm()),
        })
      : await apiFetch("/api/contractors", {
          method: "POST",
          body: JSON.stringify(payloadFromForm()),
        });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setMessage(data.error || (editingId ? t("updateFailed") : t("createFailed")));
      return;
    }
    setMessage(editingId ? t("updated") : t("created"));
    closeWizard();
    load();
  }

  async function statusAction(id: string, action: "activate" | "deactivate") {
    setMessage(null);
    const res = await apiFetch(`/api/contractors/${id}/status`, {
      method: "POST",
      body: JSON.stringify({ action }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage(data.error || t("statusFailed"));
      return;
    }
    setMessage(action === "activate" ? t("activated") : t("deactivated"));
    load();
  }

  const money = (n: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);

  const stepKey = WIZARD_STEPS[step]!;

  return (
    <div className="stack">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          !wizardOpen ? (
            <div className="inline-actions">
              <Link href="/contractors/payments?batch=1" className="button-primary">
                {t("batchPayTitle")}
              </Link>
              <Link href="/contractors/payments" className="button-secondary">
                {t("companyPaymentsTitle")}
              </Link>
              <button type="button" className="button-primary" onClick={openWizard}>
                {t("addTitle")}
              </button>
            </div>
          ) : null
        }
      />
      {message ? <p className="form-message">{message}</p> : null}

      {wizardOpen ? (
        <section className="card stack contractor-wizard">
          <div className="page-header" style={{ marginBottom: 0 }}>
            <div>
              <h2>{editingId ? t("editTitle") : t("addTitle")}</h2>
              <p className="muted">
                {t("stepOf", { current: step + 1, total: WIZARD_STEPS.length })}:{" "}
                {t(`steps.${stepKey}`)}
              </p>
            </div>
            <button type="button" className="button-link" onClick={closeWizard}>
              {t("cancelWizard")}
            </button>
          </div>

          <ol
            className="payroll-wizard-stepper payroll-wizard-stepper-line contractor-wizard-stepper"
            aria-label={t("addTitle")}
          >
            {WIZARD_STEPS.map((key, idx) => {
              const done = idx < step;
              const active = idx === step;
              return (
                <li key={key} data-active={active} data-done={done}>
                  <button
                    type="button"
                    className="payroll-wizard-step-btn"
                    disabled={idx > step || saving}
                    onClick={() => setStep(idx)}
                    aria-current={active ? "step" : undefined}
                  >
                    <span className="payroll-wizard-marker" aria-hidden>
                      {done ? "✓" : idx + 1}
                    </span>
                    <span className="payroll-wizard-step-label">{t(`steps.${key}`)}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          {step === 0 ? (
            <div className="form-grid form-grid-compact contractor-wizard-form">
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
              <div className="form-grid-full contractor-address-row">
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

          <div className="wizard-actions contractor-wizard-actions">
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
                disabled={!canContinue() || saving}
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
                {editingId ? t("saveChanges") : t("saveContractor")}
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
                  <tr key={c.id}>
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
                      <ContractorRowActions
                        contractor={c}
                        onEdit={(row) => void openEditWizard(row)}
                        onStatus={(id, action) => void statusAction(id, action)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
