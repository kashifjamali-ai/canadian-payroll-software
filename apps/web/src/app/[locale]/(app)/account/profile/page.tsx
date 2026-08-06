"use client";



import { useTranslations } from "next-intl";

import { FormEvent, useEffect, useState } from "react";

import { useRouter } from "@/i18n/navigation";

import { apiFetch } from "@/lib/auth/fetch";

import { useToast } from "@/components/ui/toast";



const CANADIAN_TIMEZONES = [

  { value: "America/St_Johns", labelKey: "tzStJohns" as const },

  { value: "America/Halifax", labelKey: "tzHalifax" as const },

  { value: "America/Toronto", labelKey: "tzToronto" as const },

  { value: "America/Winnipeg", labelKey: "tzWinnipeg" as const },

  { value: "America/Regina", labelKey: "tzRegina" as const },

  { value: "America/Edmonton", labelKey: "tzEdmonton" as const },

  { value: "America/Vancouver", labelKey: "tzVancouver" as const },

];



const LOCALES = [

  { value: "en-CA", labelKey: "localeEnCA" as const },

  { value: "pa-Guru-CA", labelKey: "localePaGuruCA" as const },

  { value: "zh-Hans-CA", labelKey: "localeZhHansCA" as const },

];



export default function ProfilePage() {

  const t = useTranslations("profile");

  const tLang = useTranslations("language");

  const { toast } = useToast();

  const router = useRouter();

  const [form, setForm] = useState({

    firstName: "",

    lastName: "",

    preferredName: "",

    jobTitle: "",

    phone: "",

    timezone: "America/Regina",

    preferredLocale: "en-CA",

    emailNotifications: true,

    newEmail: "",

  });

  const [email, setEmail] = useState("");

  const [emailVerifiedAt, setEmailVerifiedAt] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);



  useEffect(() => {

    fetch("/api/profile")

      .then((r) => r.json())

      .then((data) => {

        setEmail(data.email);

        setEmailVerifiedAt(data.emailVerifiedAt);

        setForm({

          firstName: data.firstName || "",

          lastName: data.lastName || "",

          preferredName: data.preferredName || "",

          jobTitle: data.jobTitle || "",

          phone: data.phone || "",

          timezone: data.timezone || "America/Regina",

          preferredLocale: data.preferredLocale || "en-CA",

          emailNotifications: true,

          newEmail: "",

        });

      });

  }, []);



  async function onSubmit(event: FormEvent) {

    event.preventDefault();

    setError(null);

    const { emailNotifications: _ignored, ...payload } = form;

    const response = await apiFetch("/api/profile", {

      method: "PATCH",

      body: JSON.stringify(payload),

    });

    const data = await response.json();

    if (!response.ok) {

      setError(data.error || t("saveFailed"));

      return;

    }

    toast(t("saved"));

    if (data.emailChangePending) {

      toast(t("emailChangePending"));

    }

    if (payload.preferredLocale) {

      router.replace("/account/profile", { locale: payload.preferredLocale });

      router.refresh();

    }

  }



  return (

    <section className="card stack">

      <h1>{t("title")}</h1>

      <p className="muted">{t("subtitle")}</p>



      <div className="stack">

        <label>

          {t("email")}

          <input value={email} disabled />

        </label>

        <p className="muted">

          {emailVerifiedAt ? (

            <span className="badge ok">{t("emailVerified")}</span>

          ) : (

            <span className="badge warn">{t("emailNotVerified")}</span>

          )}

        </p>

      </div>



      <form className="stack form-narrow" onSubmit={onSubmit}>

        <label>

          {t("newEmail")}

          <input

            type="email"

            value={form.newEmail}

            onChange={(e) => setForm({ ...form, newEmail: e.target.value })}

            placeholder={t("newEmailHint")}

          />

        </label>

        <label>

          {t("firstName")}

          <input

            value={form.firstName}

            onChange={(e) => setForm({ ...form, firstName: e.target.value })}

            required

          />

        </label>

        <label>

          {t("lastName")}

          <input

            value={form.lastName}

            onChange={(e) => setForm({ ...form, lastName: e.target.value })}

            required

          />

        </label>

        <label>

          {t("preferredName")}

          <input

            value={form.preferredName}

            onChange={(e) => setForm({ ...form, preferredName: e.target.value })}

          />

        </label>

        <label>

          {t("jobTitle")}

          <input

            value={form.jobTitle}

            onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}

          />

        </label>

        <label>

          {t("phone")}

          <input

            value={form.phone}

            onChange={(e) => setForm({ ...form, phone: e.target.value })}

          />

        </label>

        <label>

          {t("language")}

          <select

            value={form.preferredLocale}

            onChange={(e) => setForm({ ...form, preferredLocale: e.target.value })}

          >

            {LOCALES.map((l) => (

              <option key={l.value} value={l.value}>

                {tLang(l.value === "en-CA" ? "enCA" : l.value === "pa-Guru-CA" ? "paGuruCA" : "zhHansCA")}

              </option>

            ))}

          </select>

        </label>

        <label>

          {t("timezone")}

          <select

            value={form.timezone}

            onChange={(e) => setForm({ ...form, timezone: e.target.value })}

          >

            {CANADIAN_TIMEZONES.map((tz) => (

              <option key={tz.value} value={tz.value}>

                {t(tz.labelKey)}

              </option>

            ))}

          </select>

        </label>

        <label className="checkbox-label">

          <input

            type="checkbox"

            checked={form.emailNotifications}

            onChange={(e) => setForm({ ...form, emailNotifications: e.target.checked })}

          />

          {t("emailNotifications")}

        </label>

        <p className="muted">{t("emailNotificationsNote")}</p>

        {error ? <p className="field-error">{error}</p> : null}

        <button type="submit" className="button-primary">

          {t("save")}

        </button>

      </form>

    </section>

  );

}


