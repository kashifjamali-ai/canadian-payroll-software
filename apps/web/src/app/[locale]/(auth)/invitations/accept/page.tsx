"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch, ensureCsrfCookie } from "@/lib/auth/fetch";

type InvitationPreview = {
  email: string;
  organizationName?: string;
  companyName?: string;
  purpose?: string | null;
  orgRole?: string | null;
  companyRole?: string | null;
  clientNames?: string[];
};

export default function AcceptInvitationPage() {
  const t = useTranslations("invitations");
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") || "";
  const [invitation, setInvitation] = useState<InvitationPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/invitations/accept?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.invitation) setInvitation(data.invitation);
        else setError(data.error || t("invalid"));
      });
  }, [token, t]);

  async function accept(event: FormEvent) {
    event.preventDefault();
    await ensureCsrfCookie();
    const response = await apiFetch("/api/invitations/accept", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    const data = await response.json();
    if (response.status === 401) {
      setNeedsLogin(true);
      setError(t("mustSignIn"));
      return;
    }
    if (!response.ok) {
      setError(data.error || t("acceptFailed"));
      return;
    }
    setMessage(t("accepted"));
    router.push("/dashboard");
  }

  return (
    <AuthCard title={t("acceptTitle")} subtitle={t("acceptSubtitle")}>
      {invitation ? (
        <div className="stack">
          <p>
            {t("invitedAs")} <strong>{invitation.email}</strong>
          </p>
          {invitation.organizationName ? (
            <p>
              {t("organizationLabel")}: <strong>{invitation.organizationName}</strong>
            </p>
          ) : null}
          {invitation.companyName ? (
            <p>
              {t("companyLabel")}: <strong>{invitation.companyName}</strong>
            </p>
          ) : null}
          {invitation.clientNames && invitation.clientNames.length > 0 ? (
            <p>
              {t("clientsLabel")}: {invitation.clientNames.join(", ")}
            </p>
          ) : null}
          {invitation.orgRole || invitation.companyRole ? (
            <p className="muted">
              {t("roleLabel")}: {invitation.orgRole || invitation.companyRole}
            </p>
          ) : null}
          <p className="muted">{t("signInHint")}</p>
          <form onSubmit={accept}>
            <button type="submit" className="button-primary">
              {t("accept")}
            </button>
          </form>
          {needsLogin ? (
            <p>
              <Link href={`/login?next=${encodeURIComponent(`/invitations/accept?token=${token}`)}`}>
                {t("goToLogin")}
              </Link>
              {" · "}
              <Link href="/register">{t("goToRegister")}</Link>
            </p>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
      {message ? <p className="badge ok">{message}</p> : null}
    </AuthCard>
  );
}
