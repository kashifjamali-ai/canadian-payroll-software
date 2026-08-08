"use client";

import { useTranslations } from "next-intl";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";
import { auditActionLabel } from "@/lib/audit-labels";
import {
  DEFAULT_OVERTIME_MULTIPLIER,
  PRIMARY_PAY_TYPES,
  normalizeCompensationForPayType,
  overtimeRateFromHourly,
  usesCommissionFields,
  usesHourlyFields,
  usesPerMileFields,
  usesPieceFields,
  usesSalaryFields,
} from "@/lib/employees/compensation-fields";
import { PROVINCES } from "@/lib/provinces";
import { PayType } from "@prisma/client";

type EmployeeNote = {
  id: string;
  body: string;
  createdAt: string;
};

type PayrollHistoryRun = {
  id: string;
  label?: string;
  status: string;
  totalNet?: number | null;
  paidAt?: string | null;
  payPeriod?: { label: string; payDate: string };
};

type AuditLogEntry = {
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  createdAt: string;
};

type FieldHistoryEntry = {
  id: string;
  fieldName: string;
  fieldLabel: string;
  oldValue: string | null;
  newValue: string | null;
  actorName: string | null;
  createdAt: string;
  summary: string;
};

type EmployeeDetail = {
  id: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  preferredName: string | null;
  email: string | null;
  phone: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  provinceCode: string | null;
  postalCode: string | null;
  status: string;
  isDraft?: boolean;
  missingChecklist?: Array<{ code: string; labelKey: string; fixHref: string }>;
  positionTitle: string | null;
  employmentType: string;
  payGroupId?: string | null;
  payType: string;
  hourlyRate: number | null;
  salaryAmount: number | null;
  commissionRate: number | null;
  commissionDescription?: string | null;
  pieceRate: number | null;
  pieceUnitLabel?: string | null;
  perMileRate?: number | null;
  defaultRegularHours?: number | null;
  overtimeMultiplier?: number | null;
  basePayAmount?: number | null;
  hireDate: string | null;
  terminationDate: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
  vacationPercent: number | null;
  vacationPayMethod: string | null;
  vacationAccruedBalanceHours?: number | null;
  sinMasked?: string | null;
  banking: {
    institutionNumber: string | null;
    transitNumber: string | null;
    accountNumberMasked: string | null;
    hasAccount: boolean;
  } | null;
  taxProfile: {
    sinMasked: string | null;
    federalTD1ClaimCents: number | null;
    provincialTD1ClaimCents: number | null;
    taxProvinceCode: string | null;
    taxYear: number | null;
  } | null;
  documents: {
    id: string;
    title: string;
    category: string;
    notes: string | null;
    uploadedAt: string;
  }[];
  notes?: EmployeeNote[];
};

const TABS = [
  "overview",
  "employment",
  "compensation",
  "tax",
  "banking",
  "vacation",
  "documents",
  "notes",
  "payrollHistory",
  "history",
] as const;

type Tab = (typeof TABS)[number];

function formatDate(iso: string | null | undefined, locale: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function EmployeeDetailClient({
  employeeId,
  locale,
}: {
  employeeId: string;
  locale: string;
}) {
  const t = useTranslations("employeeDetail");
  const tEmployees = useTranslations("employees");
  const tMissing = useTranslations("employees.missingChecklist");
  const tOptions = useTranslations("options");
  const [employee, setEmployee] = useState<EmployeeDetail | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [payGroups, setPayGroups] = useState<Array<{ id: string; name: string; frequency: string }>>(
    [],
  );
  const [message, setMessage] = useState<string | null>(null);
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState("GENERAL");
  const [accountNumber, setAccountNumber] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [revealedSin, setRevealedSin] = useState<string | null>(null);
  const [revealedBank, setRevealedBank] = useState<string | null>(null);
  const [revealPassword, setRevealPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [revealTarget, setRevealTarget] = useState<"sin" | "bank" | null>(null);
  const [payrollHistory, setPayrollHistory] = useState<PayrollHistoryRun[]>([]);
  const [payrollHistoryLoading, setPayrollHistoryLoading] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [fieldHistory, setFieldHistory] = useState<FieldHistoryEntry[]>([]);
  const [fieldHistoryLoading, setFieldHistoryLoading] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/employees/${employeeId}`)
      .then((r) => r.json())
      .then((data) => setEmployee(data.employee))
      .finally(() => setLoading(false));
  }, [employeeId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    fetch("/api/pay-groups")
      .then((r) => (r.ok ? r.json() : { payGroups: [] }))
      .then((data) => setPayGroups(data.payGroups || []))
      .catch(() => setPayGroups([]));
  }, []);

  useEffect(() => {
    if (tab !== "payrollHistory") return;
    setPayrollHistoryLoading(true);
    fetch(`/api/payroll/history?employeeId=${encodeURIComponent(employeeId)}`)
      .then((r) => r.json())
      .then((data) => setPayrollHistory(data.runs || []))
      .finally(() => setPayrollHistoryLoading(false));
  }, [tab, employeeId]);

  useEffect(() => {
    if (tab !== "history") return;
    setFieldHistoryLoading(true);
    setAuditLoading(true);
    Promise.all([
      fetch(`/api/employees/${employeeId}/field-history?locale=${encodeURIComponent(locale)}`).then(
        (r) => r.json(),
      ),
      fetch("/api/audit/recent").then((r) => r.json()),
    ])
      .then(([historyData, auditData]) => {
        setFieldHistory(historyData.changes || []);
        const logs = (auditData.logs || []).filter(
          (log: AuditLogEntry) =>
            log.entityType === "Employee" && log.entityId === employeeId,
        );
        setAuditLogs(logs);
      })
      .finally(() => {
        setFieldHistoryLoading(false);
        setAuditLoading(false);
      });
  }, [tab, employeeId, locale]);

  async function save(patch: Record<string, unknown>) {
    setSaving(true);
    setMessage(null);
    const response = await apiFetch(`/api/employees/${employeeId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    setSaving(false);
    if (response.ok) {
      const data = await response.json();
      setEmployee(data.employee);
      setMessage(t("saved"));
      setAccountNumber("");
    } else {
      setMessage(t("saveFailed"));
    }
  }

  async function revealSensitive(field: "sin" | "bank", password?: string) {
    setMessage(null);
    const endpoint =
      field === "sin"
        ? `/api/employees/${employeeId}/reveal-sin`
        : `/api/employees/${employeeId}/reveal-bank`;
    const response = await apiFetch(endpoint, {
      method: "POST",
      body: JSON.stringify(password ? { password } : {}),
    });
    const data = await response.json();
    if (response.ok) {
      if (field === "sin") {
        setRevealedSin(data.sin);
      } else {
        setRevealedBank(data.accountNumber);
      }
      setRevealPassword("");
      setNeedsPassword(false);
      setRevealTarget(null);
      return;
    }
    if (
      response.status === 403 &&
      typeof data.error === "string" &&
      data.error.toLowerCase().includes("password")
    ) {
      setNeedsPassword(true);
      setRevealTarget(field);
      return;
    }
    setMessage(data.error || t("revealFailed"));
  }

  async function handleProfileSubmit(e: FormEvent) {
    e.preventDefault();
    if (!employee) return;
    await save({
      firstName: employee.firstName,
      lastName: employee.lastName,
      preferredName: employee.preferredName,
      email: employee.email,
      phone: employee.phone,
      addressLine1: employee.addressLine1,
      addressLine2: employee.addressLine2,
      city: employee.city,
      provinceCode: employee.provinceCode,
      postalCode: employee.postalCode,
      status: employee.status,
      emergencyContactName: employee.emergencyContactName,
      emergencyContactPhone: employee.emergencyContactPhone,
      emergencyContactRelation: employee.emergencyContactRelation,
    });
  }

  async function addDocument(e: FormEvent) {
    e.preventDefault();
    if (!docTitle.trim()) return;
    const response = await apiFetch(`/api/employees/${employeeId}/documents`, {
      method: "POST",
      body: JSON.stringify({ title: docTitle, category: docCategory }),
    });
    if (response.ok) {
      setDocTitle("");
      load();
      setMessage(t("documentAdded"));
    }
  }

  async function addNote(e: FormEvent) {
    e.preventDefault();
    if (!noteBody.trim()) return;
    const response = await apiFetch(`/api/employees/${employeeId}/notes`, {
      method: "POST",
      body: JSON.stringify({ body: noteBody }),
    });
    if (response.ok) {
      setNoteBody("");
      load();
      setMessage(t("noteAdded"));
    }
  }

  function updateField<K extends keyof EmployeeDetail>(field: K, value: EmployeeDetail[K]) {
    setEmployee((prev) => (prev ? { ...prev, [field]: value } : prev));
  }

  const maskedSin =
    employee?.taxProfile?.sinMasked ?? employee?.sinMasked ?? null;

  if (loading) return <p className="muted">{t("loading")}</p>;
  if (!employee) return <p className="muted">{t("notFound")}</p>;

  return (
    <div className="stack">
      <section className="card stack">
        <div className="page-header">
          <div>
            <h1>
              {employee.firstName} {employee.lastName}
            </h1>
            <p className="muted">
              #{employee.employeeNumber} ·{" "}
              <span className="badge neutral">
                {tOptions(
                  `employeeStatus.${employee.isDraft ? "DRAFT" : employee.status}` as "employeeStatus.ACTIVE",
                )}
              </span>
            </p>
            {employee.isDraft || employee.status === "DRAFT" ? (
              <div className="missing-checklist banner-warn" role="status">
                <span>{tEmployees("missingPrefix")} </span>
                {(employee.missingChecklist || []).map((item, idx) => (
                  <span key={item.code}>
                    {idx > 0 ? ", " : null}
                    <Link href={item.fixHref} className="button-link">
                      {tMissing(item.labelKey)}
                    </Link>
                  </span>
                ))}
              </div>
            ) : null}
          </div>
          <Link href="/employees" className="button-link">
            {t("backToList")}
          </Link>
        </div>

        <nav className="employee-tabs" aria-label={t("tabsLabel")}>
          {TABS.map((key) => (
            <button
              key={key}
              type="button"
              className="employee-tab"
              data-active={tab === key}
              onClick={() => setTab(key)}
            >
              {t(`tabs.${key}`)}
            </button>
          ))}
        </nav>
      </section>

      {needsPassword && revealTarget ? (
        <section className="card stack form-narrow">
          <h2>{t("revealPassword")}</h2>
          <label>
            {t("revealPassword")}
            <input
              type="password"
              value={revealPassword}
              onChange={(e) => setRevealPassword(e.target.value)}
              autoFocus
            />
          </label>
          <div className="quick-actions">
            <button
              type="button"
              className="button-primary"
              onClick={() => void revealSensitive(revealTarget, revealPassword)}
            >
              {revealTarget === "sin" ? t("revealSin") : t("revealBank")}
            </button>
            <button
              type="button"
              className="button-link"
              onClick={() => {
                setNeedsPassword(false);
                setRevealTarget(null);
                setRevealPassword("");
              }}
            >
              {t("cancelReveal")}
            </button>
          </div>
        </section>
      ) : null}

      {tab === "overview" && (
        <form className="card stack employee-detail-form" onSubmit={handleProfileSubmit}>
          <h2>{t("tabs.overview")}</h2>
          <div className="form-grid form-grid-compact form-grid-dense">
            <label>
              {t("employeeStatus")}
              <select
                value={employee.status}
                onChange={(e) => updateField("status", e.target.value)}
              >
                {(["ONBOARDING", "ACTIVE", "INACTIVE", "TERMINATED"] as const).map((v) => (
                  <option key={v} value={v}>
                    {tOptions(`employeeStatus.${v}`)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("preferredName")}
              <input
                value={employee.preferredName || ""}
                onChange={(e) => updateField("preferredName", e.target.value || null)}
              />
            </label>
            <label>
              {t("firstName")}
              <input
                value={employee.firstName}
                onChange={(e) => updateField("firstName", e.target.value)}
                required
              />
            </label>
            <label>
              {t("lastName")}
              <input
                value={employee.lastName}
                onChange={(e) => updateField("lastName", e.target.value)}
                required
              />
            </label>
            <label>
              {t("email")}
              <input
                type="email"
                value={employee.email || ""}
                onChange={(e) => updateField("email", e.target.value || null)}
              />
            </label>
            <label>
              {t("phone")}
              <input
                type="tel"
                value={employee.phone || ""}
                onChange={(e) => updateField("phone", e.target.value || null)}
              />
            </label>
            <label className="form-grid-full">
              {t("addressLine1")}
              <input
                value={employee.addressLine1 || ""}
                onChange={(e) => updateField("addressLine1", e.target.value || null)}
              />
            </label>
            <label>
              {t("city")}
              <input
                value={employee.city || ""}
                onChange={(e) => updateField("city", e.target.value || null)}
              />
            </label>
            <label>
              {t("province")}
              <select
                value={employee.provinceCode || ""}
                onChange={(e) => updateField("provinceCode", e.target.value || null)}
              >
                <option value="">—</option>
                {PROVINCES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button type="submit" className="button-primary" disabled={saving}>
            {t("save")}
          </button>
        </form>
      )}

      {tab === "employment" && (
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            save({
              positionTitle: employee.positionTitle,
              employmentType: employee.employmentType,
              payGroupId: employee.payGroupId || null,
              hireDate: employee.hireDate,
              terminationDate: employee.terminationDate,
            });
          }}
        >
          <h2>{t("tabs.employment")}</h2>
          <div className="form-grid form-grid-compact form-grid-dense">
            <label>
              {t("position")}
              <input
                value={employee.positionTitle || ""}
                onChange={(e) => updateField("positionTitle", e.target.value || null)}
              />
            </label>
            <label>
              {t("employmentType")}
              <select
                value={employee.employmentType}
                onChange={(e) => updateField("employmentType", e.target.value)}
              >
                {(["FULL_TIME", "PART_TIME", "SEASONAL", "CONTRACT"] as const).map((v) => (
                  <option key={v} value={v}>
                    {tOptions(`employmentType.${v}`)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("payGroup")}
              <select
                value={employee.payGroupId || ""}
                onChange={(e) => updateField("payGroupId", e.target.value || null)}
              >
                <option value="">{t("payGroupNone")}</option>
                {payGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <span className="field-hint">{t("payGroupHint")}</span>
            </label>
            <label>
              {t("hireDate")}
              <input
                type="date"
                value={employee.hireDate?.slice(0, 10) || ""}
                onChange={(e) =>
                  updateField(
                    "hireDate",
                    e.target.value ? new Date(e.target.value).toISOString() : null,
                  )
                }
              />
            </label>
          </div>
          <button type="submit" className="button-primary" disabled={saving}>
            {t("save")}
          </button>
        </form>
      )}

      {tab === "compensation" && (
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            const normalized = normalizeCompensationForPayType({
              payType: employee.payType as PayType,
              hourlyRate: employee.hourlyRate,
              salaryAmount: employee.salaryAmount,
              commissionRate: employee.commissionRate,
              commissionDescription: employee.commissionDescription,
              pieceRate: employee.pieceRate,
              pieceUnitLabel: employee.pieceUnitLabel,
              perMileRate: employee.perMileRate,
              defaultRegularHours: employee.defaultRegularHours,
              overtimeMultiplier: employee.overtimeMultiplier,
              basePayAmount: employee.basePayAmount,
            });
            save(normalized);
          }}
        >
          <h2>{t("tabs.compensation")}</h2>
          <div className="form-grid form-grid-compact form-grid-dense">
            <label>
              {t("payType")}
              <select
                value={employee.payType}
                onChange={(e) => {
                  const nextType = e.target.value as PayType;
                  const cleared = normalizeCompensationForPayType({
                    payType: nextType,
                    hourlyRate: null,
                    salaryAmount: null,
                    commissionRate: null,
                    pieceRate: null,
                    perMileRate: null,
                    defaultRegularHours: nextType === PayType.HOURLY ? 40 : null,
                    overtimeMultiplier:
                      nextType === PayType.HOURLY ? DEFAULT_OVERTIME_MULTIPLIER : null,
                  });
                  setEmployee((prev) => (prev ? { ...prev, ...cleared } : prev));
                }}
              >
                {PRIMARY_PAY_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {tOptions(`payType.${v}` as "payType.HOURLY")}
                  </option>
                ))}
              </select>
            </label>
            {usesHourlyFields(employee.payType) ? (
              <>
                <label>
                  {t("hourlyRate")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={employee.hourlyRate ?? ""}
                    onChange={(e) => {
                      const hourlyRate = e.target.value ? parseFloat(e.target.value) : null;
                      const overtimeMultiplier =
                        employee.overtimeMultiplier ?? DEFAULT_OVERTIME_MULTIPLIER;
                      setEmployee((prev) =>
                        prev
                          ? {
                              ...prev,
                              hourlyRate,
                              overtimeMultiplier,
                            }
                          : prev,
                      );
                    }}
                  />
                </label>
                <label>
                  {t("overtimeRate")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      overtimeRateFromHourly(
                        employee.hourlyRate,
                        employee.overtimeMultiplier ?? DEFAULT_OVERTIME_MULTIPLIER,
                      ) ?? ""
                    }
                    onChange={(e) => {
                      const ot = e.target.value ? parseFloat(e.target.value) : null;
                      const hourly = employee.hourlyRate;
                      if (ot != null && hourly != null && hourly > 0) {
                        updateField(
                          "overtimeMultiplier",
                          Math.round((ot / hourly) * 1000) / 1000,
                        );
                      }
                    }}
                  />
                  <span className="field-hint">{t("overtimeRateHint")}</span>
                </label>
                <label>
                  {t("defaultRegularHours")}
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    value={employee.defaultRegularHours ?? ""}
                    onChange={(e) =>
                      updateField(
                        "defaultRegularHours",
                        e.target.value ? parseFloat(e.target.value) : null,
                      )
                    }
                  />
                </label>
              </>
            ) : null}
            {usesSalaryFields(employee.payType) ? (
              <>
                <label>
                  {t("salaryAmount")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={employee.salaryAmount ?? ""}
                    onChange={(e) =>
                      updateField(
                        "salaryAmount",
                        e.target.value ? parseFloat(e.target.value) : null,
                      )
                    }
                  />
                </label>
                <label>
                  {t("standardHours")}
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    value={employee.defaultRegularHours ?? 40}
                    onChange={(e) =>
                      updateField(
                        "defaultRegularHours",
                        e.target.value ? parseFloat(e.target.value) : 40,
                      )
                    }
                  />
                  <span className="field-hint">{t("standardHoursHint")}</span>
                </label>
              </>
            ) : null}
            {usesCommissionFields(employee.payType) ? (
              <>
                <label>
                  {t("commissionRate")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={employee.commissionRate ?? ""}
                    onChange={(e) =>
                      updateField(
                        "commissionRate",
                        e.target.value ? parseFloat(e.target.value) : null,
                      )
                    }
                  />
                  <span className="field-hint">{t("commissionRateHint")}</span>
                </label>
                <label>
                  {t("basePayAmount")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={employee.basePayAmount ?? ""}
                    onChange={(e) =>
                      updateField(
                        "basePayAmount",
                        e.target.value ? parseFloat(e.target.value) : null,
                      )
                    }
                  />
                </label>
              </>
            ) : null}
            {usesPerMileFields(employee.payType) ? (
              <label>
                {t("perMileRate")}
                <input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={employee.perMileRate ?? ""}
                  onChange={(e) =>
                    updateField("perMileRate", e.target.value ? parseFloat(e.target.value) : null)
                  }
                />
              </label>
            ) : null}
            {usesPieceFields(employee.payType) ? (
              <label>
                {t("pieceRate")}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={employee.pieceRate ?? ""}
                  onChange={(e) =>
                    updateField("pieceRate", e.target.value ? parseFloat(e.target.value) : null)
                  }
                />
              </label>
            ) : null}
          </div>
          <button type="submit" className="button-primary" disabled={saving}>
            {t("save")}
          </button>
        </form>
      )}

      {tab === "tax" && (
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            save({
              taxProfile: {
                federalTD1ClaimCents: employee.taxProfile?.federalTD1ClaimCents,
                provincialTD1ClaimCents: employee.taxProfile?.provincialTD1ClaimCents,
                taxProvinceCode: employee.taxProfile?.taxProvinceCode,
                taxYear: employee.taxProfile?.taxYear,
              },
            });
          }}
        >
          <h2>{t("tabs.tax")}</h2>
          <p className="muted">{t("taxNote")}</p>
          {maskedSin || revealedSin ? (
            <div className="stack">
              <p>
                {t("sinMasked")}: {revealedSin ?? maskedSin}
              </p>
              {!revealedSin ? (
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => void revealSensitive("sin")}
                >
                  {t("revealSin")}
                </button>
              ) : null}
            </div>
          ) : (
            <p className="muted">{t("noSin")}</p>
          )}
          <div className="form-grid form-grid-compact form-grid-dense">
            <label>
              {t("federalTd1")}
              <input
                type="number"
                min="0"
                value={employee.taxProfile?.federalTD1ClaimCents ?? ""}
                onChange={(e) =>
                  setEmployee((prev) =>
                    prev
                      ? {
                          ...prev,
                          taxProfile: {
                            ...prev.taxProfile!,
                            federalTD1ClaimCents: e.target.value
                              ? parseInt(e.target.value, 10)
                              : null,
                          },
                        }
                      : prev,
                  )
                }
              />
            </label>
            <label>
              {t("provincialTd1")}
              <input
                type="number"
                min="0"
                value={employee.taxProfile?.provincialTD1ClaimCents ?? ""}
                onChange={(e) =>
                  setEmployee((prev) =>
                    prev
                      ? {
                          ...prev,
                          taxProfile: {
                            ...prev.taxProfile!,
                            provincialTD1ClaimCents: e.target.value
                              ? parseInt(e.target.value, 10)
                              : null,
                          },
                        }
                      : prev,
                  )
                }
              />
            </label>
            <label>
              {t("taxProvince")}
              <select
                value={employee.taxProfile?.taxProvinceCode || ""}
                onChange={(e) =>
                  setEmployee((prev) =>
                    prev
                      ? {
                          ...prev,
                          taxProfile: {
                            ...prev.taxProfile!,
                            taxProvinceCode: e.target.value || null,
                          },
                        }
                      : prev,
                  )
                }
              >
                <option value="">—</option>
                {PROVINCES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("taxYear")}
              <input
                type="number"
                value={employee.taxProfile?.taxYear ?? new Date().getFullYear()}
                onChange={(e) =>
                  setEmployee((prev) =>
                    prev
                      ? {
                          ...prev,
                          taxProfile: {
                            ...prev.taxProfile!,
                            taxYear: parseInt(e.target.value, 10),
                          },
                        }
                      : prev,
                  )
                }
              />
            </label>
          </div>
          <button type="submit" className="button-primary" disabled={saving}>
            {t("save")}
          </button>
        </form>
      )}

      {tab === "banking" && (
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            save({
              banking: {
                institutionNumber: employee.banking?.institutionNumber,
                transitNumber: employee.banking?.transitNumber,
                accountNumber: accountNumber || undefined,
              },
            });
          }}
        >
          <h2>{t("tabs.banking")}</h2>
          {employee.banking?.accountNumberMasked || revealedBank ? (
            <div className="stack">
              <p>
                {t("accountMasked")}: {revealedBank ?? employee.banking?.accountNumberMasked}
              </p>
              {!revealedBank && employee.banking?.hasAccount ? (
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => void revealSensitive("bank")}
                >
                  {t("revealBank")}
                </button>
              ) : null}
            </div>
          ) : (
            <p className="badge warn">{t("noBanking")}</p>
          )}
          <div className="form-grid form-grid-compact form-grid-dense">
            <label>
              {t("institutionNumber")}
              <input
                value={employee.banking?.institutionNumber || ""}
                onChange={(e) =>
                  setEmployee((prev) =>
                    prev
                      ? {
                          ...prev,
                          banking: {
                            ...prev.banking!,
                            institutionNumber: e.target.value || null,
                          },
                        }
                      : prev,
                  )
                }
              />
            </label>
            <label>
              {t("transitNumber")}
              <input
                value={employee.banking?.transitNumber || ""}
                onChange={(e) =>
                  setEmployee((prev) =>
                    prev
                      ? {
                          ...prev,
                          banking: {
                            ...prev.banking!,
                            transitNumber: e.target.value || null,
                          },
                        }
                      : prev,
                  )
                }
              />
            </label>
            <label className="form-grid-full">
              {t("accountNumber")}
              <input
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={t("accountNumberPlaceholder")}
              />
            </label>
          </div>
          <button type="submit" className="button-primary" disabled={saving}>
            {t("save")}
          </button>
        </form>
      )}

      {tab === "vacation" && (
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            save({
              vacationPercent: employee.vacationPercent,
              // EACH_PAY = paid each period; RETAINED = Accrue (same field pay stubs read).
              vacationPayMethod: employee.vacationPayMethod || "EACH_PAY",
            });
          }}
        >
          <h2>{t("tabs.vacation")}</h2>
          <div className="form-grid form-grid-compact form-grid-dense">
            <label>
              {t("vacationPercent")}
              <input
                type="number"
                min="0"
                max="100"
                step="0.001"
                value={employee.vacationPercent ?? ""}
                onChange={(e) =>
                  updateField(
                    "vacationPercent",
                    e.target.value ? parseFloat(e.target.value) : null,
                  )
                }
              />
            </label>
            <label>
              {t("vacationPayMethod")}
              <select
                value={employee.vacationPayMethod || "EACH_PAY"}
                onChange={(e) => updateField("vacationPayMethod", e.target.value || "EACH_PAY")}
              >
                <option value="EACH_PAY">{t("vacationEachPay")}</option>
                <option value="RETAINED">{t("vacationRetained")}</option>
              </select>
            </label>
            {(employee.vacationPayMethod || "EACH_PAY") === "RETAINED" ? (
              <label>
                {t("vacationAccruedBalance")}
                <input
                  type="number"
                  readOnly
                  value={employee.vacationAccruedBalanceHours ?? 0}
                  aria-readonly="true"
                />
                <span className="field-hint">{t("vacationAccruedBalanceHint")}</span>
              </label>
            ) : null}
          </div>
          <button type="submit" className="button-primary" disabled={saving}>
            {t("save")}
          </button>
        </form>
      )}

      {tab === "documents" && (
        <section className="card stack">
          <h2>{t("tabs.documents")}</h2>
          {employee.documents.length === 0 ? (
            <p className="muted">{t("noDocuments")}</p>
          ) : (
            <ul className="timeline">
              {employee.documents.map((doc) => (
                <li key={doc.id} className="timeline-item">
                  <span className="timeline-dot" aria-hidden />
                  <div>
                    <strong>{doc.title}</strong>
                    <p className="timeline-meta muted">
                      {doc.category} · {formatDate(doc.uploadedAt, locale)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <form className="stack form-narrow" onSubmit={addDocument}>
            <label>
              {t("documentTitle")}
              <input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} required />
            </label>
            <label>
              {t("documentCategory")}
              <input value={docCategory} onChange={(e) => setDocCategory(e.target.value)} />
            </label>
            <button type="submit" className="button-secondary">
              {t("addDocument")}
            </button>
          </form>
        </section>
      )}

      {tab === "notes" && (
        <section className="card stack">
          <h2>{t("tabs.notes")}</h2>
          {!employee.notes?.length ? (
            <p className="muted">{t("noNotes")}</p>
          ) : (
            <ul className="timeline">
              {employee.notes.map((note) => (
                <li key={note.id} className="timeline-item">
                  <span className="timeline-dot" aria-hidden />
                  <div>
                    <p>{note.body}</p>
                    <p className="timeline-meta muted">{formatDate(note.createdAt, locale)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <form className="stack form-narrow" onSubmit={addNote}>
            <label>
              {t("noteBody")}
              <textarea
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                rows={4}
                required
              />
            </label>
            <button type="submit" className="button-secondary">
              {t("addNote")}
            </button>
          </form>
        </section>
      )}

      {tab === "payrollHistory" && (
        <section className="card stack">
          <h2>{t("tabs.payrollHistory")}</h2>
          {payrollHistoryLoading ? (
            <p className="muted">{t("loading")}</p>
          ) : payrollHistory.length === 0 ? (
            <p className="muted">{t("noPayrollHistory")}</p>
          ) : (
            <ul className="timeline">
              {payrollHistory.map((run) => (
                <li key={run.id} className="timeline-item">
                  <span className="timeline-dot" aria-hidden />
                  <div>
                    <strong>{run.payPeriod?.label ?? run.label ?? run.id}</strong>
                    <p className="timeline-meta muted">
                      {run.status}
                      {run.paidAt ? ` · ${formatDate(run.paidAt, locale)}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="muted">{t("enginePending")}</p>
        </section>
      )}

      {tab === "history" && (
        <section className="card stack">
          <h2>{t("tabs.history")}</h2>
          <p className="muted">{t("historyHelp")}</p>
          {fieldHistoryLoading || auditLoading ? (
            <p className="muted">{t("loading")}</p>
          ) : fieldHistory.length === 0 && auditLogs.length === 0 ? (
            <p className="muted">{t("noFieldHistory")}</p>
          ) : (
            <ul className="timeline">
              {[
                ...fieldHistory.map((change) => ({
                  id: `field-${change.id}`,
                  at: change.createdAt,
                  title: change.summary,
                  meta: `${change.fieldLabel}${change.actorName ? ` · ${change.actorName}` : ""} · ${formatDate(change.createdAt, locale)}`,
                })),
                ...auditLogs.map((log) => ({
                  id: `audit-${log.id}`,
                  at: log.createdAt,
                  title: auditActionLabel(log.action),
                  meta: formatDate(log.createdAt, locale),
                })),
              ]
                .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
                .map((entry) => (
                  <li key={entry.id} className="timeline-item">
                    <span className="timeline-dot" aria-hidden />
                    <div>
                      <strong>{entry.title}</strong>
                      <p className="timeline-meta muted">{entry.meta}</p>
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </section>
      )}

      {message ? <p className="badge ok">{message}</p> : null}
    </div>
  );
}
