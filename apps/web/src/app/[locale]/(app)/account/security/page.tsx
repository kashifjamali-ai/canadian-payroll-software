import { getTranslations, setRequestLocale } from "next-intl/server";

import { MfaSetupPanel } from "@/components/auth/mfa-setup-panel";

import {

  ChangePasswordPanel,

  LoginActivityPanel,

  SessionsPanel,

} from "@/components/account/security-panels";

import { requireAppContext } from "@/lib/tenant/guards";



type PageProps = { params: Promise<{ locale: string }> };



const EXTRA_SECTIONS = [

  "trustedDevices",

  "recoveryCodes",

  "passkeys",

  "singleSignOn",

  "apiAccess",

] as const;



export default async function SecurityPage({ params }: PageProps) {

  const { locale } = await params;

  setRequestLocale(locale);

  const ctx = await requireAppContext(locale);

  const t = await getTranslations("auth");

  const tSec = await getTranslations("security");



  return (

    <div className="settings-grid">

      <section className="card stack">

        <div>

          <h1>{t("security")}</h1>

          <p className="muted">{t("mfaDescription")}</p>

        </div>

        <MfaSetupPanel initialEnabled={ctx.user.mfaEnabled} />

      </section>

      <ChangePasswordPanel />

      <SessionsPanel />

      <LoginActivityPanel />

      {EXTRA_SECTIONS.map((key) => (

        <section key={key} className="card stack">

          <h2>{tSec(key)}</h2>

          <p className="muted">{tSec("notConfigured")}</p>

        </section>

      ))}

    </div>

  );

}


