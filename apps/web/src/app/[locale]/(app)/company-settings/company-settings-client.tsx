"use client";

import { CompanyRole } from "@prisma/client";
import { useTranslations } from "next-intl";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/navigation";
import {
  PAYMENT_METHODS,
  PAYROLL_FREQUENCIES,
  REMITTANCE_FREQUENCIES,
} from "@/lib/payroll-options";
import { apiFetch } from "@/lib/auth/fetch";
import { PROVINCES } from "@/lib/provinces";
import {
  ACCOUNTANT_ACCESS_ROLE_OPTIONS,
  COMPANY_INVITE_ROLE_OPTIONS,
  friendlyCompanyRole,
} from "@/lib/rbac/friendly-roles";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/shell/status-badge";
import { CompanyBrandingSection } from "./company-branding-section";
import { CompanyPayCodesSection } from "./company-pay-codes-section";

type PayrollFoundation = {
  payrollFrequency?: string | null;
  defaultPaymentMethod?: string | null;
  remittanceFrequency?: string | null;
};

type CompanyData = {
  legalName?: string;
  operatingName?: string | null;
  provinceCode?: string;
  businessNumber?: string | null;
  craPayrollAccount?: string | null;
  gstHstNumber?: string | null;
  wcbNumber?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  postalCode?: string | null;
  mainPhone?: string | null;
  generalEmail?: string | null;
  website?: string | null;
  payrollContactName?: string | null;
  payrollContactEmail?: string | null;
  payrollContactPhone?: string | null;
  payrollFoundation?: PayrollFoundation | null;
  payCodeCatalog?: unknown;
  logoPath?: string | null;
  brandColor?: string | null;
  emailSignature?: string | null;
  pdfBrandingEnabled?: boolean;
};

type Invitation = {
  id: string;
  email: string;
  status: string;
  companyRole: string | null;
  target: string;
  purpose?: string | null;
  expiresAt: string;
};

type AuditLog = {
  id: string;
  action: string;
  entityType: string | null;
  createdAt: string;
};

type SettingsTab =
  | "profile"
  | "taxAccounts"
  | "branding"
  | "payrollSettings"
  | "payrollConfig"
  | "usersAccess"
  | "accountantAccess"
  | "documents"
  | "auditLog";

const TAB_IDS: SettingsTab[] = [
  "profile",
  "taxAccounts",
  "branding",
  "payrollSettings",
  "payrollConfig",
  "usersAccess",
  "accountantAccess",
  "documents",
  "auditLog",
];

const TAB_ALIASES: Record<string, SettingsTab> = {
  general: "profile",
};

function resolveTab(value: string | null): SettingsTab {
  if (!value) return "profile";
  if (TAB_ALIASES[value]) return TAB_ALIASES[value];
  if (TAB_IDS.includes(value as SettingsTab)) return value as SettingsTab;
  return "profile";
}

const ACCOUNTANT_PERMISSIONS = [
  { key: "viewPayroll", working: true },
  { key: "editPayroll", working: true },
  { key: "companySettings", working: true },
  { key: "yearEnd", working: false },
] as const;

export function CompanySettingsClient({
  initial,
  title,
}: {
  initial: { legalName: string; provinceCode: string; role: string };
  title: string;
}) {
  const t = useTranslations("company");
  const tWizard = useTranslations("wizard");
  const tOptions = useTranslations("options");
  const tRoles = useTranslations("roles");
  const tCommon = useTranslations("common");
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [tab, setTab] = useState<SettingsTab>(resolveTab(tabParam));
  const [company, setCompany] = useState<CompanyData>({});
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<CompanyRole>(CompanyRole.PAYROLL_PREPARER);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    setTab(resolveTab(tabParam));
  }, [tabParam]);

  const loadInvitations = useCallback(() => {
    fetch("/api/invitations")
      .then((r) => r.json())
      .then((data) => {
        setInvitations(
          (data.invitations || []).filter(
            (inv: Invitation) => inv.target === "COMPANY" && inv.status === "PENDING",
          ),
        );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/companies/current")
      .then((r) => r.json())
      .then((data) => setCompany(data.company || {}));
    loadInvitations();
  }, [loadInvitations]);

  useEffect(() => {
    if (tab !== "auditLog") return;
    fetch("/api/audit/recent")
      .then((r) => (r.ok ? r.json() : { logs: [] }))
      .then((data) => setAuditLogs(data.logs || []))
      .catch(() => setAuditLogs([]));
  }, [tab]);

  function updateField(field: keyof CompanyData, value: string) {
    setCompany((prev) => ({ ...prev, [field]: value }));
  }

  function updateFoundation(field: keyof PayrollFoundation, value: string) {
    setCompany((prev) => ({
      ...prev,
      payrollFoundation: { ...prev.payrollFoundation, [field]: value },
    }));
  }

  function roleLabel(key: string) {
    try {
      return tRoles(key);
    } catch {
      return friendlyCompanyRole(key);
    }
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    const response = await apiFetch("/api/companies/current", {
      method: "PATCH",
      body: JSON.stringify({
        operatingName: company.operatingName,
        addressLine1: company.addressLine1,
        addressLine2: company.addressLine2,
        city: company.city,
        postalCode: company.postalCode,
        mainPhone: company.mainPhone,
        generalEmail: company.generalEmail,
        website: company.website,
        payrollContactName: company.payrollContactName,
        payrollContactEmail: company.payrollContactEmail,
        payrollContactPhone: company.payrollContactPhone,
      }),
    });
    setSaving(false);
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error || t("saveFailed"));
      return;
    }
    setMessage(t("saved"));
  }

  async function saveTaxAccounts(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    const response = await apiFetch("/api/companies/current", {
      method: "PATCH",
      body: JSON.stringify({
        businessNumber: company.businessNumber,
        craPayrollAccount: company.craPayrollAccount,
        gstHstNumber: company.gstHstNumber,
        wcbNumber: company.wcbNumber,
      }),
    });
    setSaving(false);
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error || t("saveFailed"));
      return;
    }
    setMessage(t("saved"));
  }

  async function savePayrollSettings(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    const response = await apiFetch("/api/companies/current", {
      method: "PATCH",
      body: JSON.stringify({
        payrollFoundation: company.payrollFoundation,
      }),
    });
    setSaving(false);
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error || t("saveFailed"));
      return;
    }
    setMessage(t("saved"));
  }

  async function sendInvite(
    event: FormEvent,
    roles: readonly { readonly value: CompanyRole; readonly key: string }[],
    purpose: "EMPLOYER_USER" | "ACCOUNTANT_ACCESS",
  ) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const response = await apiFetch("/api/invitations", {
      method: "POST",
      body: JSON.stringify({
        email: inviteEmail,
        target: "COMPANY",
        companyRole: inviteRole,
        purpose,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || t("inviteFailed"));
      return;
    }
    setInviteEmail("");
    setInviteRole(roles[0]?.value ?? CompanyRole.PAYROLL_PREPARER);
    setMessage(t("inviteSent"));
    loadInvitations();
  }

  function invitationsForTab(purpose: "EMPLOYER_USER" | "ACCOUNTANT_ACCESS") {
    return invitations.filter((inv) => {
      if (inv.target !== "COMPANY" || inv.status !== "PENDING") return false;
      if (inv.purpose === purpose) return true;
      if (!inv.purpose) {
        return purpose === "EMPLOYER_USER"
          ? inv.companyRole === "COMPANY_ADMIN" || !inv.companyRole
          : inv.companyRole !== "COMPANY_ADMIN";
      }
      return false;
    });
  }

  async function resend(id: string) {
    await apiFetch(`/api/invitations/${id}/resend`, { method: "POST", body: "{}" });
    loadInvitations();
  }

  async function revoke(id: string) {
    await apiFetch(`/api/invitations/${id}/revoke`, { method: "POST", body: "{}" });
    loadInvitations();
  }

  function renderInvitationsTable(
    purpose: "EMPLOYER_USER" | "ACCOUNTANT_ACCESS",
    revokeLabel?: string,
  ) {
    const rows = invitationsForTab(purpose);
    if (rows.length === 0) {
      return <p className="muted">{t("noPendingInvites")}</p>;
    }
    return (
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{t("inviteEmail")}</th>
              <th>{t("yourRole")}</th>
              <th>{t("inviteStatus")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((inv) => (
              <tr key={inv.id}>
                <td>{inv.email}</td>
                <td>{friendlyCompanyRole(inv.companyRole)}</td>
                <td>
                  <StatusBadge label={t("inviteStatus")} tone="warn" />
                </td>
                <td className="table-actions">
                  <button type="button" className="button-link" onClick={() => void resend(inv.id)}>
                    {t("resendInvite")}
                  </button>
                  <button type="button" className="button-link" onClick={() => void revoke(inv.id)}>
                    {revokeLabel || t("revokeInvite")}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  function renderInviteForm(
    roles: readonly { readonly value: CompanyRole; readonly key: string }[],
    purpose: "EMPLOYER_USER" | "ACCOUNTANT_ACCESS",
  ) {
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          void sendInvite(e, roles, purpose);
        }}
      >
        <label>
          {t("inviteEmail")}
          <input
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            required
          />
        </label>
        <label>
          {t("yourRole")}
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as CompanyRole)}
          >
            {roles.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {roleLabel(opt.key)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="button-secondary">
          {t("sendInvite")}
        </button>
      </form>
    );
  }

  const foundation = company.payrollFoundation || {};

  return (
    <div className="stack">
      <section className="card stack">
        <h1>{title}</h1>
        <div className="company-name-display">
          <div className="stat">
            <span className="muted">{t("legalName")}</span>
            <strong>{initial.legalName}</strong>
          </div>
          <div className="stat">
            <span className="muted">{t("province")}</span>
            <strong>{initial.provinceCode}</strong>
          </div>
          <div className="stat">
            <span className="muted">{t("yourRole")}</span>
            <strong>{initial.role}</strong>
          </div>
        </div>
        <Link href="/onboarding/company" className="button-link">
          {t("addCompany")}
        </Link>
      </section>

      <div className="settings-tabs" role="tablist" aria-label={title}>
        {TAB_IDS.map((id) => (
          <Link
            key={id}
            href={`/company-settings?tab=${id}`}
            role="tab"
            aria-selected={tab === id}
            className="settings-tab"
            data-active={tab === id ? "true" : "false"}
          >
            {t(`tabs.${id}`)}
          </Link>
        ))}
      </div>

      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
      {message ? <p className="badge ok">{message}</p> : null}

      {tab === "profile" ? (
        <form className="settings-grid" onSubmit={(e) => void saveProfile(e)}>
          <section className="card stack">
            <h2>{t("tabs.profile")}</h2>
            <label>
              {t("operatingName")}
              <input
                value={company.operatingName || ""}
                onChange={(e) => updateField("operatingName", e.target.value)}
              />
            </label>
            <label>
              {tWizard("addressLine1")}
              <input
                value={company.addressLine1 || ""}
                onChange={(e) => updateField("addressLine1", e.target.value)}
              />
            </label>
            <label>
              {t("addressLine2")}
              <input
                value={company.addressLine2 || ""}
                onChange={(e) => updateField("addressLine2", e.target.value)}
              />
            </label>
            <label>
              {tWizard("city")}
              <input
                value={company.city || ""}
                onChange={(e) => updateField("city", e.target.value)}
              />
            </label>
            <label>
              {t("province")}
              <select value={company.provinceCode || initial.provinceCode} disabled>
                {PROVINCES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {tWizard("postalCode")}
              <input
                value={company.postalCode || ""}
                onChange={(e) => updateField("postalCode", e.target.value)}
              />
            </label>
          </section>

          <section className="card stack">
            <h2>{tWizard("contacts")}</h2>
            <label>
              {tWizard("mainPhone")}
              <input
                value={company.mainPhone || ""}
                onChange={(e) => updateField("mainPhone", e.target.value)}
              />
            </label>
            <label>
              {tWizard("generalEmail")}
              <input
                type="email"
                value={company.generalEmail || ""}
                onChange={(e) => updateField("generalEmail", e.target.value)}
              />
            </label>
            <label>
              {t("website")}
              <input
                value={company.website || ""}
                onChange={(e) => updateField("website", e.target.value)}
              />
            </label>
            <label>
              {tWizard("payrollContactName")}
              <input
                value={company.payrollContactName || ""}
                onChange={(e) => updateField("payrollContactName", e.target.value)}
              />
            </label>
            <label>
              {tWizard("payrollContactEmail")}
              <input
                type="email"
                value={company.payrollContactEmail || ""}
                onChange={(e) => updateField("payrollContactEmail", e.target.value)}
              />
            </label>
            <label>
              {t("payrollContactPhone")}
              <input
                value={company.payrollContactPhone || ""}
                onChange={(e) => updateField("payrollContactPhone", e.target.value)}
              />
            </label>
            <button type="submit" className="button-primary" disabled={saving}>
              {t("save")}
            </button>
          </section>
        </form>
      ) : null}

      {tab === "taxAccounts" ? (
        <form className="settings-grid" onSubmit={(e) => void saveTaxAccounts(e)}>
          <section className="card stack">
            <h2>{t("tabs.taxAccounts")}</h2>
            <p className="muted">{t("taxAccountsNote")}</p>
            <label>
              {t("businessNumber")}
              <input
                value={company.businessNumber || ""}
                onChange={(e) => updateField("businessNumber", e.target.value)}
              />
            </label>
            <label>
              {tWizard("craPayrollAccount")}
              <input
                value={company.craPayrollAccount || ""}
                onChange={(e) => updateField("craPayrollAccount", e.target.value)}
              />
            </label>
            <label>
              {t("gstHstNumber")}
              <input
                value={company.gstHstNumber || ""}
                onChange={(e) => updateField("gstHstNumber", e.target.value)}
              />
            </label>
            <label>
              {t("wcbNumber")}
              <input
                value={company.wcbNumber || ""}
                onChange={(e) => updateField("wcbNumber", e.target.value)}
              />
            </label>
            <button type="submit" className="button-primary" disabled={saving}>
              {t("save")}
            </button>
          </section>
        </form>
      ) : null}

      {tab === "branding" ? (
        <CompanyBrandingSection
          company={company}
          onChange={(patch) => setCompany((prev) => ({ ...prev, ...patch }))}
          onSaved={() => setMessage(t("saved"))}
        />
      ) : null}

      {tab === "payrollSettings" ? (
        <form className="settings-grid" onSubmit={(e) => void savePayrollSettings(e)}>
          <section className="card stack">
            <h2>{t("tabs.payrollSettings")}</h2>
            <label>
              {tWizard("payrollFrequency")}
              <select
                value={foundation.payrollFrequency || "BIWEEKLY"}
                onChange={(e) => updateFoundation("payrollFrequency", e.target.value)}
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
                value={foundation.defaultPaymentMethod || "DIRECT_DEPOSIT"}
                onChange={(e) => updateFoundation("defaultPaymentMethod", e.target.value)}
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
                value={foundation.remittanceFrequency || "MONTHLY"}
                onChange={(e) => updateFoundation("remittanceFrequency", e.target.value)}
              >
                {REMITTANCE_FREQUENCIES.map((o) => (
                  <option key={o.value} value={o.value}>
                    {tOptions(o.labelKey)}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="button-primary" disabled={saving}>
              {t("save")}
            </button>
          </section>
        </form>
      ) : null}

      {tab === "payrollConfig" ? (
        <CompanyPayCodesSection
          initialCatalog={company.payCodeCatalog}
          onSaved={() => setMessage(t("saved"))}
        />
      ) : null}

      {tab === "usersAccess" ? (
        <section className="card stack">
          <h2>{t("usersAccess")}</h2>
          <p className="muted">{t("usersAccessNote")}</p>
          {renderInviteForm(COMPANY_INVITE_ROLE_OPTIONS, "EMPLOYER_USER")}
          <h3>{t("pendingInvites")}</h3>
          {renderInvitationsTable("EMPLOYER_USER")}
        </section>
      ) : null}

      {tab === "accountantAccess" ? (
        <section className="card stack">
          <h2>{t("tabs.accountantAccess")}</h2>
          <p className="muted">{t("accountantAccessNote")}</p>
          <p className="muted">{t("accountantActiveNote")}</p>
          {renderInviteForm(ACCOUNTANT_ACCESS_ROLE_OPTIONS, "ACCOUNTANT_ACCESS")}

          <fieldset className="form-fieldset stack">
            <legend>{t("accountantPermissions")}</legend>
            <p className="muted">{t("accountantPermissionsNote")}</p>
            {ACCOUNTANT_PERMISSIONS.map((perm) => (
              <label key={perm.key} className="checkbox-row">
                <input type="checkbox" checked={perm.working} disabled readOnly />
                <span>
                  {t(`accountantPerm.${perm.key}`)}
                  {!perm.working ? (
                    <>
                      {" "}
                      <StatusBadge label={tCommon("comingSprint3")} tone="neutral" />
                    </>
                  ) : null}
                </span>
              </label>
            ))}
          </fieldset>

          <h3>{t("pendingInvites")}</h3>
          {renderInvitationsTable("ACCOUNTANT_ACCESS", t("removeAccess"))}
        </section>
      ) : null}

      {tab === "documents" ? (
        <section className="card stack">
          <h2>{t("tabs.documents")}</h2>
          <EmptyState
            title={t("documentsEmptyTitle")}
            description={t("documentsEmptyBody")}
          />
          <button type="button" className="button-primary" disabled title={tCommon("comingSprint3")}>
            {tCommon("comingSprint3")}
          </button>
        </section>
      ) : null}

      {tab === "auditLog" ? (
        <section className="card stack">
          <h2>{t("tabs.auditLog")}</h2>
          {auditLogs.length === 0 ? (
            <p className="muted">{t("noAudit")}</p>
          ) : (
            <ul className="timeline">
              {auditLogs.slice(0, 12).map((log) => (
                <li key={log.id} className="timeline-item">
                  <span className="timeline-dot" aria-hidden />
                  <div>
                    <strong>{log.action}</strong>
                    <p className="timeline-meta muted">
                      {log.entityType ? `${log.entityType} · ` : ""}
                      {new Date(log.createdAt).toLocaleString()}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Link href="/reports" className="button-link">
            {t("viewFullAudit")}
          </Link>
        </section>
      ) : null}
    </div>
  );
}
