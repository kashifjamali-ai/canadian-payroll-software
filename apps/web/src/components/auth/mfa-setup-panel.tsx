"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { apiFetch } from "@/lib/auth/fetch";

export function MfaSetupPanel({ initialEnabled }: { initialEnabled: boolean }) {
  const t = useTranslations("auth");
  const [enabled, setEnabled] = useState(initialEnabled);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [manualSecret, setManualSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [disablePassword, setDisablePassword] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function beginSetup() {
    setError(null);
    setMessage(null);
    const response = await fetch("/api/auth/mfa/setup");
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("mfaSetupFailed"));
      return;
    }
    setQrDataUrl(data.qrDataUrl);
    setManualSecret(data.manualSecret);
  }

  async function confirmSetup(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const response = await apiFetch("/api/auth/mfa/setup", {
      method: "POST",
      body: JSON.stringify({ code }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("mfaSetupFailed"));
      return;
    }
    setEnabled(true);
    setBackupCodes(data.backupCodes);
    setQrDataUrl(null);
    setManualSecret(null);
    setMessage(t("mfaEnabled"));
  }

  async function turnOff(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const response = await apiFetch("/api/auth/mfa/setup", {
      method: "DELETE",
      body: JSON.stringify({ password: disablePassword }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("mfaSetupFailed"));
      return;
    }
    setEnabled(false);
    setBackupCodes(null);
    setDisablePassword("");
    setMessage(t("mfaDisabled"));
  }

  return (
    <div className="stack">
      <p>
        {t("mfaStatus")}: <strong>{enabled ? t("mfaOn") : t("mfaOff")}</strong>
      </p>

      {!enabled ? (
        <>
          <button type="button" className="button-primary" onClick={beginSetup}>
            {t("mfaStartSetup")}
          </button>
          {qrDataUrl ? (
            <form className="stack" onSubmit={confirmSetup}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt={t("mfaQrAlt")} width={180} height={180} />
              <p className="muted">
                {t("mfaManualSecret")}: <code>{manualSecret}</code>
              </p>
              <label>
                {t("mfaCode")}
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                />
              </label>
              <button type="submit" className="button-primary">
                {t("mfaConfirm")}
              </button>
            </form>
          ) : null}
        </>
      ) : (
        <form className="stack" onSubmit={turnOff}>
          <label>
            {t("mfaDisablePassword")}
            <input
              type="password"
              value={disablePassword}
              onChange={(e) => setDisablePassword(e.target.value)}
              required
            />
          </label>
          <button type="submit" className="button-danger">
            {t("mfaDisable")}
          </button>
        </form>
      )}

      {backupCodes ? (
        <div className="stat">
          <strong>{t("mfaBackupCodes")}</strong>
          <ul>
            {backupCodes.map((item) => (
              <li key={item}>
                <code>{item}</code>
              </li>
            ))}
          </ul>
          <p className="muted">{t("mfaBackupHint")}</p>
        </div>
      ) : null}

      {message ? <p className="badge ok">{message}</p> : null}
      {error ? <p className="badge danger">{error}</p> : null}
    </div>
  );
}
