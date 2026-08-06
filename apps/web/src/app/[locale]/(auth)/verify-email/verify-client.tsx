"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";

export function VerifyEmailClient() {
  const t = useTranslations("auth");
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token");
  const pending = params.get("pending");
  const [status, setStatus] = useState<string>(
    pending ? t("verifyPending") : t("verifyWorking"),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json();
      if (cancelled) return;
      if (!response.ok) {
        setError(data.error || t("verifyFailed"));
        return;
      }
      setStatus(t("verifySuccess"));
      setTimeout(() => router.push("/onboarding/company"), 800);
    })();
    return () => {
      cancelled = true;
    };
  }, [token, router, t]);

  return (
    <AuthCard title={t("verifyTitle")} subtitle={t("verifySubtitle")}>
      <p>{status}</p>
      {pending ? <p className="muted">{t("verifyDevHint")}</p> : null}
      {error ? <p className="field-error">{error}</p> : null}
    </AuthCard>
  );
}
