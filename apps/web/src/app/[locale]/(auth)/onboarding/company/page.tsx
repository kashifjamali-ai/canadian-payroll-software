"use client";



import { useTranslations } from "next-intl";

import { FormEvent, useEffect, useState } from "react";

import { AuthCard } from "@/components/auth/auth-card";

import { useRouter } from "@/i18n/navigation";

import { apiFetch } from "@/lib/auth/fetch";

import { PROVINCES } from "@/lib/provinces";

import {

  PAYMENT_METHODS,

  PAYROLL_FREQUENCIES,

  REMITTANCE_FREQUENCIES,

} from "@/lib/payroll-options";



const STEPS = [

  "basics",

  "address",

  "contacts",

  "taxIds",

  "payrollFoundation",

  "review",

] as const;



type FormState = {

  legalName: string;

  operatingName: string;

  provinceCode: string;

  businessType: string;

  industry: string;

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

  remittanceFrequency: string;

};



export default function OnboardingCompanyPage() {

  const t = useTranslations("company");

  const tWizard = useTranslations("wizard");

  const tOptions = useTranslations("options");

  const router = useRouter();

  const [step, setStep] = useState(0);

  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<FormState>({

    legalName: "Prairie Demo Payroll Inc.",

    operatingName: "Prairie Demo",

    provinceCode: "SK",

    businessType: "",

    industry: "",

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

    remittanceFrequency: "MONTHLY",

  });



  function update(field: keyof FormState, value: string) {

    setForm((prev) => ({ ...prev, [field]: value }));

  }



  async function submitAll(event: FormEvent) {

    event.preventDefault();

    setError(null);

    const response = await apiFetch("/api/companies", {

      method: "POST",

      body: JSON.stringify({

        ...form,

        setupStep: 6,

        payrollFoundation: {

          payrollFrequency: form.payrollFrequency,

          defaultPaymentMethod: form.defaultPaymentMethod,

          remittanceFrequency: form.remittanceFrequency,

        },

      }),

    });

    const data = await response.json();

    if (!response.ok) {

      setError(data.error || t("createFailed"));

      return;

    }

    router.push("/dashboard");

    router.refresh();

  }



  return (

    <AuthCard title={t("onboardingTitle")} subtitle={t("onboardingSubtitle")}>

      <div className="wizard-steps">

        {STEPS.map((s, idx) => (

          <span

            key={s}

            className="wizard-step"

            data-active={idx === step ? "true" : "false"}

          >

            {tWizard(s)}

          </span>

        ))}

      </div>



      <form className="stack" onSubmit={step === STEPS.length - 1 ? submitAll : (e) => e.preventDefault()}>

        {step === 0 ? (

          <>

            <label>

              {t("legalName")}

              <input value={form.legalName} onChange={(e) => update("legalName", e.target.value)} required />

            </label>

            <label>

              {t("operatingName")}

              <input value={form.operatingName} onChange={(e) => update("operatingName", e.target.value)} />

            </label>

            <label>

              {t("province")}

              <select value={form.provinceCode} onChange={(e) => update("provinceCode", e.target.value)}>

                {PROVINCES.map((p) => (

                  <option key={p.code} value={p.code}>

                    {p.name}

                  </option>

                ))}

              </select>

            </label>

            <p className="muted">{t("quebecNote")}</p>

          </>

        ) : null}



        {step === 1 ? (

          <>

            <label>

              {tWizard("addressLine1")}

              <input value={form.addressLine1} onChange={(e) => update("addressLine1", e.target.value)} />

            </label>

            <label>

              {tWizard("city")}

              <input value={form.city} onChange={(e) => update("city", e.target.value)} />

            </label>

            <label>

              {tWizard("postalCode")}

              <input value={form.postalCode} onChange={(e) => update("postalCode", e.target.value)} />

            </label>

          </>

        ) : null}



        {step === 2 ? (

          <>

            <label>

              {tWizard("mainPhone")}

              <input value={form.mainPhone} onChange={(e) => update("mainPhone", e.target.value)} />

            </label>

            <label>

              {tWizard("generalEmail")}

              <input type="email" value={form.generalEmail} onChange={(e) => update("generalEmail", e.target.value)} />

            </label>

            <label>

              {tWizard("payrollContactName")}

              <input value={form.payrollContactName} onChange={(e) => update("payrollContactName", e.target.value)} />

            </label>

            <label>

              {tWizard("payrollContactEmail")}

              <input type="email" value={form.payrollContactEmail} onChange={(e) => update("payrollContactEmail", e.target.value)} />

            </label>

          </>

        ) : null}



        {step === 3 ? (

          <>

            <label>

              {tWizard("businessNumber")}

              <input value={form.businessNumber} onChange={(e) => update("businessNumber", e.target.value)} />

            </label>

            <label>

              {tWizard("craPayrollAccount")}

              <input value={form.craPayrollAccount} onChange={(e) => update("craPayrollAccount", e.target.value)} />

            </label>

          </>

        ) : null}



        {step === 4 ? (

          <>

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

              {tWizard("remittanceFrequency")}

              <select

                value={form.remittanceFrequency}

                onChange={(e) => update("remittanceFrequency", e.target.value)}

              >

                {REMITTANCE_FREQUENCIES.map((o) => (

                  <option key={o.value} value={o.value}>

                    {tOptions(o.labelKey)}

                  </option>

                ))}

              </select>

            </label>

          </>

        ) : null}



        {step === 5 ? (

          <div className="stack">

            <p>

              <strong>{form.legalName}</strong> ({form.provinceCode})

            </p>

            <p className="muted">{form.operatingName}</p>

            <p className="muted">

              {tWizard("payrollFrequency")}: {tOptions(PAYROLL_FREQUENCIES.find((f) => f.value === form.payrollFrequency)?.labelKey || "freqBiweekly")}

            </p>

            <p className="muted">

              {tWizard("defaultPaymentMethod")}: {tOptions(PAYMENT_METHODS.find((m) => m.value === form.defaultPaymentMethod)?.labelKey || "payDirectDeposit")}

            </p>

            <p className="muted">

              {tWizard("remittanceFrequency")}: {tOptions(REMITTANCE_FREQUENCIES.find((r) => r.value === form.remittanceFrequency)?.labelKey || "remitMonthly")}

            </p>

          </div>

        ) : null}



        {error ? <p className="field-error">{error}</p> : null}



        <div className="header-actions">

          {step > 0 ? (

            <button type="button" className="button-secondary" onClick={() => setStep(step - 1)}>

              {tWizard("back")}

            </button>

          ) : null}

          {step < STEPS.length - 1 ? (

            <button type="button" className="button-primary" onClick={() => setStep(step + 1)}>

              {tWizard("next")}

            </button>

          ) : (

            <button type="submit" className="button-primary">

              {t("createCompany")}

            </button>

          )}

        </div>

      </form>

    </AuthCard>

  );

}


