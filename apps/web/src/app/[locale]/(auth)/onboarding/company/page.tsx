"use client";

import { useTranslations } from "next-intl";
import { FormEvent, useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";
import { PROVINCES } from "@/lib/provinces";
import {
  PAYMENT_METHODS,
  PAYROLL_FREQUENCIES,
  REMITTER_TYPES,
} from "@/lib/payroll-options";

const STEPS = ["companySetup", "payrollDefaults", "review"] as const;

type FormState = {
  legalName: string;
  operatingName: string;
  provinceCode: string;
  addressLine1: string;
  city: string;
  postalCode: string;
  mainPhone: string;
  generalEmail: string;
  businessNumber: string;
  craPayrollAccount: string;
  payrollContactName: string;
  payrollContactEmail: string;
  payrollFrequency: string;
  defaultPaymentMethod: string;
  remitterType: string;
  remittanceFrequency: string;
  vacationPercent: string;
};

export default function OnboardingCompanyPage() {
  const t = useTranslations("company");
  const tWizard = useTranslations("wizard");
  const tOptions = useTranslations("options");
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>({
    legalName: "Prairie Demo Payroll Inc.",
    operatingName: "Prairie Demo",
    provinceCode: "SK",
    addressLine1: "",
    city: "",
    postalCode: "",
    mainPhone: "",
    generalEmail: "",
    businessNumber: "",
    craPayrollAccount: "",
    payrollContactName: "",
    payrollContactEmail: "",
    payrollFrequency: "BIWEEKLY",
    defaultPaymentMethod: "DIRECT_DEPOSIT",
    remitterType: "REGULAR",
    remittanceFrequency: "MONTHLY",
    vacationPercent: "4.0",
  });

  function update(field: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function submitAll(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    const response = await apiFetch("/api/companies", {
      method: "POST",
      body: JSON.stringify({
        legalName: form.legalName,
        operatingName: form.operatingName,
        provinceCode: form.provinceCode,
        addressLine1: form.addressLine1,
        city: form.city,
        postalCode: form.postalCode,
        mainPhone: form.mainPhone,
        generalEmail: form.generalEmail || undefined,
        businessNumber: form.businessNumber || undefined,
        craPayrollAccount: form.craPayrollAccount || undefined,
        payrollContactName: form.payrollContactName || undefined,
        payrollContactEmail: form.payrollContactEmail || undefined,
        setupStep: 6,
        payrollFoundation: {
          payrollFrequency: form.payrollFrequency,
          defaultPaymentMethod: form.defaultPaymentMethod,
          remittanceFrequency:
            form.remitterType === "QUARTERLY" ? "QUARTERLY" : "MONTHLY",
          remitterType: form.remitterType,
          defaultVacationTreatment: form.vacationPercent,
        },
      }),
    });
    const data = await response.json();
    setSaving(false);
    if (!response.ok) {
      setError(data.error || t("createFailed"));
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  const remitterLabel =
    tOptions(
      REMITTER_TYPES.find((r) => r.value === form.remitterType)?.labelKey || "remitterRegular",
    );

  return (
    <AuthCard title={t("onboardingTitle")} subtitle={t("onboardingLightSubtitle")}>
      <div className="onboarding-light">
        <ol className="onboarding-stepper" aria-label={tWizard("basics")}>
          {STEPS.map((key, idx) => (
            <li
              key={key}
              data-active={idx === step}
              data-done={idx < step}
            >
              <span className="onboarding-step-marker" aria-hidden>
                {idx < step ? "✓" : idx + 1}
              </span>
              <span>{tWizard(key)}</span>
            </li>
          ))}
        </ol>

        <form
          className="stack onboarding-form"
          onSubmit={step === STEPS.length - 1 ? (e) => void submitAll(e) : (e) => e.preventDefault()}
        >
          {step === 0 ? (
            <section className="stack onboarding-section">
              <h2>{tWizard("businessDetails")}</h2>
              <div className="form-grid form-grid-compact">
                <label>
                  {t("legalName")}
                  <input
                    value={form.legalName}
                    onChange={(e) => update("legalName", e.target.value)}
                    required
                  />
                </label>
                <label>
                  {tWizard("craPayrollAccount")}
                  <input
                    value={form.craPayrollAccount}
                    onChange={(e) => update("craPayrollAccount", e.target.value)}
                    placeholder="12345 6789 RP0001"
                  />
                  <span className="field-hint">{tWizard("craAccountHint")}</span>
                </label>
                <label>
                  {t("operatingName")}
                  <input
                    value={form.operatingName}
                    onChange={(e) => update("operatingName", e.target.value)}
                  />
                </label>
                <label>
                  {t("province")}
                  <select
                    value={form.provinceCode}
                    onChange={(e) => update("provinceCode", e.target.value)}
                  >
                    {PROVINCES.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {tWizard("addressLine1")}
                  <input
                    value={form.addressLine1}
                    onChange={(e) => update("addressLine1", e.target.value)}
                  />
                </label>
                <label>
                  {tWizard("city")}
                  <input value={form.city} onChange={(e) => update("city", e.target.value)} />
                </label>
                <label>
                  {tWizard("postalCode")}
                  <input
                    value={form.postalCode}
                    onChange={(e) => update("postalCode", e.target.value)}
                  />
                </label>
                <label>
                  {tWizard("businessNumber")}
                  <input
                    value={form.businessNumber}
                    onChange={(e) => update("businessNumber", e.target.value)}
                  />
                </label>
                <label>
                  {tWizard("mainPhone")}
                  <input
                    value={form.mainPhone}
                    onChange={(e) => update("mainPhone", e.target.value)}
                  />
                </label>
                <label>
                  {tWizard("generalEmail")}
                  <input
                    type="email"
                    value={form.generalEmail}
                    onChange={(e) => update("generalEmail", e.target.value)}
                  />
                </label>
              </div>
              <p className="muted">{t("quebecNote")}</p>
            </section>
          ) : null}

          {step === 1 ? (
            <section className="stack onboarding-section">
              <h2>{tWizard("payrollDefaultsTitle")}</h2>
              <div className="form-grid form-grid-compact">
                <label>
                  {tWizard("payrollFrequency")}
                  <select
                    value={form.payrollFrequency}
                    onChange={(e) => update("payrollFrequency", e.target.value)}
                  >
                    {PAYROLL_FREQUENCIES.map((o) => (
                      <option key={o.value} value={o.value}>
                        {tOptions(o.labelKey)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {tWizard("defaultPaymentMethod")}
                  <select
                    value={form.defaultPaymentMethod}
                    onChange={(e) => update("defaultPaymentMethod", e.target.value)}
                  >
                    {PAYMENT_METHODS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {tOptions(o.labelKey)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {tWizard("remitterType")}
                  <select
                    value={form.remitterType}
                    onChange={(e) => {
                      const value = e.target.value;
                      update("remitterType", value);
                      update(
                        "remittanceFrequency",
                        value === "QUARTERLY" ? "QUARTERLY" : "MONTHLY",
                      );
                    }}
                  >
                    {REMITTER_TYPES.map((o) => (
                      <option key={o.value} value={o.value}>
                        {tOptions(o.labelKey)} — {tOptions(o.hintKey)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {tWizard("vacationPayPercent")}
                  <input
                    value={form.vacationPercent}
                    onChange={(e) => update("vacationPercent", e.target.value)}
                  />
                </label>
                <label>
                  {tWizard("payrollContactName")}
                  <input
                    value={form.payrollContactName}
                    onChange={(e) => update("payrollContactName", e.target.value)}
                  />
                </label>
                <label>
                  {tWizard("payrollContactEmail")}
                  <input
                    type="email"
                    value={form.payrollContactEmail}
                    onChange={(e) => update("payrollContactEmail", e.target.value)}
                  />
                </label>
              </div>
              <p className="settings-callout settings-callout-soft" role="note">
                {tWizard("defaultsBanner")}
              </p>
            </section>
          ) : null}

          {step === 2 ? (
            <section className="stack onboarding-section">
              <h2>{tWizard("review")}</h2>
              <dl className="onboarding-review">
                <div>
                  <dt>{t("legalName")}</dt>
                  <dd>
                    {form.legalName} ({form.provinceCode})
                  </dd>
                </div>
                <div>
                  <dt>{t("operatingName")}</dt>
                  <dd>{form.operatingName || "—"}</dd>
                </div>
                <div>
                  <dt>{tWizard("payrollFrequency")}</dt>
                  <dd>
                    {tOptions(
                      PAYROLL_FREQUENCIES.find((f) => f.value === form.payrollFrequency)
                        ?.labelKey || "freqBiweekly",
                    )}
                  </dd>
                </div>
                <div>
                  <dt>{tWizard("remitterType")}</dt>
                  <dd>{remitterLabel}</dd>
                </div>
              </dl>
            </section>
          ) : null}

          {error ? (
            <p className="field-error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="onboarding-actions">
            {step > 0 ? (
              <button
                type="button"
                className="button-secondary"
                onClick={() => setStep(step - 1)}
                disabled={saving}
              >
                {tWizard("back")}
              </button>
            ) : (
              <span />
            )}
            {step < STEPS.length - 1 ? (
              <button
                type="button"
                className="button-primary"
                onClick={() => setStep(step + 1)}
              >
                {tWizard("continue")}
              </button>
            ) : (
              <button type="submit" className="button-primary" disabled={saving}>
                {t("createCompany")}
              </button>
            )}
          </div>
        </form>
      </div>
    </AuthCard>
  );
}
