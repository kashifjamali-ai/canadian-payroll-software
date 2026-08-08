"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import { ActivityTimeline } from "@/components/activity-timeline";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge, toneForCompanyStatus } from "@/components/shell/status-badge";
import { apiFetch } from "@/lib/auth/fetch";

type AccountantDashboardData = {
  payrollsDue: number;
  overduePayrolls: number;
  waitingForClientInput: number;
  missingCompanySetup: number;
  pendingInvitations: number;
};

type ClientRow = {
  id: string;
  legalName: string;
  operatingName: string | null;
  provinceCode: string;
  clientStatus: string;
  status: string;
  needsSetup?: boolean;
  continueSetup?: boolean;
};

export function AccountantDashboardClient() {
  const t = useTranslations("dashboard");
  const tClients = useTranslations("clients");
  const tOptions = useTranslations("options");
  const [data, setData] = useState<AccountantDashboardData | null>(null);
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetch("/api/dashboard").then((r) => r.json()), fetch("/api/clients").then((r) => r.json())])
      .then(([dash, clientData]) => {
        setData(dash);
        setClients(clientData.clients || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const setupIncomplete = useMemo(
    () => clients.filter((c) => c.needsSetup || c.continueSetup),
    [clients],
  );

  const hasClients = clients.length > 0;

  const widgets: {
    key: keyof AccountantDashboardData;
    label: string;
    href: string;
    tone: "danger" | "warn" | "neutral";
  }[] = [
    { key: "payrollsDue", label: t("payrollDue"), href: "/payroll", tone: "warn" },
    {
      key: "waitingForClientInput",
      label: t("payrollWaiting"),
      href: "/clients",
      tone: "warn",
    },
    {
      key: "pendingInvitations",
      label: t("pendingInvites"),
      href: "/accountant-users",
      tone: "neutral",
    },
    {
      key: "missingCompanySetup",
      label: t("clientsMissingSetup"),
      href: "/clients",
      tone: "warn",
    },
  ];

  function statusLabel(code: string) {
    try {
      return tOptions(`companyStatus.${code}`) || code;
    } catch {
      return code;
    }
  }

  async function enterWorkspace(companyId: string) {
    const response = await apiFetch("/api/companies/switch", {
      method: "POST",
      body: JSON.stringify({ companyId }),
    });
    if (response.ok) window.location.href = "/dashboard";
  }

  return (
    <div className="stack">
      <PageHeader
        title={t("welcomeAccountant")}
        subtitle={t("accountantSubtitle")}
        actions={
          <Link href="/clients" className="button-primary">
            {t("addClient")}
          </Link>
        }
      />

      <section className="card stack" aria-label={t("operationalOverview")}>
        <h2>{t("operationalOverview")}</h2>
        <div className="dashboard-widgets">
          {widgets.map(({ key, label, href, tone }) => {
            const value = data?.[key] ?? 0;
            return (
              <Link
                key={key}
                href={href}
                className="dashboard-widget"
                data-tone={!loading && value > 0 ? tone : undefined}
              >
                <span className="muted">{label}</span>
                <strong>{loading ? "…" : value}</strong>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="card stack">
        <h2>{t("clientsMissingSetup")}</h2>
        {loading ? (
          <p className="muted">{t("loading")}</p>
        ) : setupIncomplete.length === 0 ? (
          <p className="muted">{t("setupComplete")}</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{tClients("colName")}</th>
                  <th>{tClients("colProvince")}</th>
                  <th>{tClients("colStatus")}</th>
                  <th>{t("colAction")}</th>
                </tr>
              </thead>
              <tbody>
                {setupIncomplete.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.legalName}</strong>
                      {c.operatingName ? (
                        <div className="muted">{c.operatingName}</div>
                      ) : null}
                    </td>
                    <td>{c.provinceCode}</td>
                    <td>
                      <StatusBadge
                        label={statusLabel(c.clientStatus || c.status)}
                        tone={toneForCompanyStatus(c.clientStatus || c.status)}
                      />
                    </td>
                    <td className="table-actions">
                      <Link href={`/clients/${c.id}`} className="button-link">
                        {t("continueSetup")}
                      </Link>
                      <button
                        type="button"
                        className="button-link"
                        onClick={() => void enterWorkspace(c.id)}
                      >
                        {tClients("enterWorkspace")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card stack">
        <h2>{t("quickActions")}</h2>
        <div className="quick-actions">
          <Link href="/clients" className="button-primary">
            {t("addClient")}
          </Link>
          <Link href="/clients?invite=1" className="button-secondary">
            {t("inviteClient")}
          </Link>
          <Link href="/clients" className="button-secondary">
            {t("openClient")}
          </Link>
          {hasClients ? (
            <Link href="/payroll" className="button-secondary">
              {t("createPayroll")}
            </Link>
          ) : (
            <Link href="/clients" className="button-secondary" title={t("createPayrollNeedClient")}>
              {t("createPayroll")}
            </Link>
          )}
        </div>
        {!hasClients && !loading ? (
          <p className="muted">{t("createPayrollNeedClient")}</p>
        ) : null}
      </section>

      <section className="card stack">
        <h2>{t("recentActivity")}</h2>
        <ActivityTimeline limit={8} />
      </section>
    </div>
  );
}
