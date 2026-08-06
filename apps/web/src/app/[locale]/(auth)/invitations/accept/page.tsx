"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { useRouter } from "@/i18n/navigation";
import { apiFetch, ensureCsrfCookie } from "@/lib/auth/fetch";

export default function AcceptInvitationPage() {
  const t = useTranslations("invitations");
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") || "";
  const [invitation, setInvitation] = useState<{
    email: string;
    organizationName?: string;
    companyName?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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
          {invitation.organizationName ? <p>{invitation.organizationName}</p> : null}
          {invitation.companyName ? <p>{invitation.companyName}</p> : null}
          <form onSubmit={accept}>
            <button type="submit" className="button-primary">
              {t("accept")}
            </button>
          </form>
        </div>
      ) : null}
      {error ? <p className="field-error">{error}</p> : null}
      {message ? <p className="badge ok">{message}</p> : null}
    </AuthCard>
  );
}
