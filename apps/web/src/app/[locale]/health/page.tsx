"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Link } from "@/i18n/navigation";

type HealthResponse = {
  status: "healthy" | "degraded";
  application: { status: string };
  database: {
    status: string;
    connected: boolean;
    latencyMs: number | null;
    host: string | null;
    port: string | null;
    databaseName: string | null;
  };
  environment: {
    nodeEnv: string;
    documentLocale: string;
  };
};

export default function HealthPage() {
  const t = useTranslations("health");
  const tApp = useTranslations("app");
  const locale = useLocale();
  const [data, setData] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/health", { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const json = (await response.json()) as HealthResponse;
        if (!cancelled) setData(json);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unknown error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const overallOk = data?.status === "healthy";

  return (
    <div className="shell">
      <header className="header">
        <div className="brand">
          <Link href="/login" className="brand-name">
            {tApp("name")}
          </Link>
          <div className="brand-tagline">{t("internalOnly")}</div>
        </div>
        <div className="header-actions">
          <LanguageSwitcher />
        </div>
      </header>
      <main className="main">
        <section className="card stack">
          <div>
            <h1>{t("title")}</h1>
            <p className="muted">{t("noSecrets")}</p>
          </div>
          {!data && !error ? <p>{t("checking")}</p> : null}
          {error ? (
            <p className="badge danger">
              {t("degraded")}: {error}
            </p>
          ) : null}
          {data ? (
            <>
              <span className={`badge ${overallOk ? "ok" : "warn"}`}>
                {overallOk ? t("ok") : t("degraded")}
              </span>
              <div className="grid">
                <div className="stat">
                  <span className="muted">{t("application")}</span>
                  <strong>
                    {data.application.status === "healthy" ? t("running") : t("degraded")}
                  </strong>
                </div>
                <div className="stat">
                  <span className="muted">{t("database")}</span>
                  <strong>
                    {data.database.connected ? t("connected") : t("disconnected")}
                  </strong>
                </div>
                <div className="stat">
                  <span className="muted">{t("environment")}</span>
                  <strong>
                    {data.environment.nodeEnv === "development"
                      ? "Development"
                      : data.environment.nodeEnv}
                  </strong>
                </div>
              </div>
              <div className="card" style={{ boxShadow: "none" }}>
                <div className="kv">
                  <span>{t("host")}</span>
                  <strong>{data.database.host ?? "—"}</strong>
                </div>
                <div className="kv">
                  <span>{t("port")}</span>
                  <strong>{data.database.port ?? "—"}</strong>
                </div>
                <div className="kv">
                  <span>{t("databaseName")}</span>
                  <strong>{data.database.databaseName ?? "—"}</strong>
                </div>
                <div className="kv">
                  <span>{t("interfaceLocale")}</span>
                  <strong>{locale}</strong>
                </div>
                <div className="kv">
                  <span>{t("documentLocale")}</span>
                  <strong>{data.environment.documentLocale}</strong>
                </div>
              </div>
            </>
          ) : null}
        </section>
      </main>
    </div>
  );
}
