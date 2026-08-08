"use client";

import { useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";
import { canStoreSin, sinNeedsYearEndVerification } from "@/lib/canada/sin";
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
import { mergePayCodeCatalog } from "@/lib/payroll/pay-codes";
import { PROVINCES } from "@/lib/provinces";
import { PageHeader } from "@/components/shell/page-header";
import { FormField } from "@/components/ui/form-field";
import { PayType } from "@prisma/client";

const ALL_STEPS = [
  "personal",
  "employment",
  "compensation",
  "tax",
  "banking",
  "vacation",
  "documents",
  "items",
  "review",
] as const;

/** Payroll-ready fast path — remaining profile fields later via employee detail / resume. */
const QUICK_STEPS = ["personal", "compensation", "banking", "review"] as const;

type Step = (typeof ALL_STEPS)[number];
type WizardPath = "quick" | "complete";

type EmployeeDraft = Record<string, unknown> & {
  id: string;
  wizardStep?: number;
  sinNeedsVerification?: boolean;
  sinMasked?: string | null;
  documents?: unknown[];
};

type MissingItem = {
  key: string;
  step: Step;
  warning?: boolean;
};

export function EmployeeWizardClient({ resumeId }: { resumeId?: string }) {
  const t = useTranslations("employeeWizard");
  const tOptions = useTranslations("options");
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialPath =
    searchParams.get("path") === "complete" || searchParams.get("mode") === "complete"
      ? "complete"
      : "quick";
  const [path, setPath] = useState<WizardPath>(initialPath);
  const [stepIdx, setStepIdx] = useState(0);
  const [employeeId, setEmployeeId] = useState<string | null>(resumeId ?? null);
  const [employee, setEmployee] = useState<EmployeeDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string | boolean | number | string[]>>({});
  const [payGroups, setPayGroups] = useState<Array<{ id: string; name: string; frequency: string }>>(
    [],
  );
  const [catalogLabels, setCatalogLabels] = useState<
    Array<{ code: string; label: string; kind: string }>
  >([]);
  const initStarted = useRef(false);

  const steps = useMemo(
    () => (path === "quick" ? ([...QUICK_STEPS] as Step[]) : ([...ALL_STEPS] as Step[])),
    [path],
  );
  const currentStep = steps[stepIdx] ?? "personal";
  const sinValue = String(form.sin ?? "");
  const sinSoftInvalid = Boolean(sinValue.trim()) && !canStoreSin(sinValue);
  const sinNeedsVerify = sinValue.trim()
    ? sinNeedsYearEndVerification(sinValue)
    : Boolean(employee?.sinNeedsVerification ?? true);

  const missingItems = useMemo(() => {
    const items: MissingItem[] = [];
    if (!String(form.hireDate ?? "").trim()) {
      items.push({
        key: "hireDate",
        step: path === "quick" ? "personal" : "employment",
      });
    }
    if (path === "complete") {
      if (!String(form.taxProvinceCode ?? form.provinceCode ?? "").trim()) {
        items.push({ key: "tax", step: "tax" });
      }
      if (
        form.vacationPercent === undefined ||
        form.vacationPercent === null ||
        String(form.vacationPercent).trim() === ""
      ) {
        items.push({ key: "vacation", step: "vacation" });
      }
      const hasDocs =
        Boolean(String(form.documentTitle ?? "").trim()) ||
        (Array.isArray(employee?.documents) && employee.documents.length > 0);
      if (!hasDocs) {
        items.push({ key: "documents", step: "documents" });
      }
    }
    if (sinNeedsVerify || sinSoftInvalid) {
      items.push({ key: "sin", step: "personal", warning: true });
    }
    return items;
  }, [form, employee, sinNeedsVerify, sinSoftInvalid, path]);

  function goToStep(step: Step) {
    const idx = steps.indexOf(step);
    if (idx >= 0) setStepIdx(idx);
  }

  function switchPath(next: WizardPath) {
    if (next === path) return;
    setPath(next);
    setStepIdx(0);
    const url = new URL(window.location.href);
    url.searchParams.set("path", next);
    window.history.replaceState({}, "", url.toString());
  }

  const loadEmployee = useCallback(async (id: string) => {
    const res = await fetch(`/api/employees/${id}`);
    const data = await res.json();
    if (data.employee) {
      setEmployee(data.employee);
      setForm((prev) => ({ ...prev, ...flattenEmployee(data.employee) }));
      if (data.employee.wizardStep) {
        // Resume into complete path when the draft is past the quick-add steps.
        const resumedStep = Math.max(data.employee.wizardStep - 1, 0);
        if (resumedStep > QUICK_STEPS.length - 1) {
          setPath("complete");
          setStepIdx(Math.min(resumedStep, ALL_STEPS.length - 1));
        } else {
          setStepIdx(Math.min(resumedStep, QUICK_STEPS.length - 1));
        }
      }
    }
  }, []);

  useEffect(() => {
    fetch("/api/pay-groups")
      .then((r) => (r.ok ? r.json() : { payGroups: [] }))
      .then((data) => setPayGroups(data.payGroups || []))
      .catch(() => setPayGroups([]));
    fetch("/api/companies/current")
      .then((r) => (r.ok ? r.json() : { company: null }))
      .then((data: { company?: { payCodeCatalog?: unknown } | null }) => {
        const catalog = mergePayCodeCatalog(data.company?.payCodeCatalog);
        setCatalogLabels([
          ...catalog.income.map((c) => ({ code: c.code, label: c.label, kind: c.kind })),
          ...catalog.deduction
            .filter((c) => !c.system)
            .map((c) => ({ code: c.code, label: c.label, kind: c.kind })),
          ...catalog.benefit.map((c) => ({ code: c.code, label: c.label, kind: c.kind })),
        ]);
      })
      .catch(() => setCatalogLabels([]));
  }, []);

  useEffect(() => {
    if (initStarted.current) return;
    initStarted.current = true;

    async function init() {
      const id = resumeId ?? searchParams.get("id");
      if (id) {
        setEmployeeId(id);
        await loadEmployee(id);
        setLoading(false);
        return;
      }
      const idempotencyKey =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? `draft-${crypto.randomUUID()}`
          : `draft-${Date.now()}`;
      const res = await apiFetch("/api/employees/draft", {
        method: "POST",
        body: "{}",
        headers: { "Idempotency-Key": idempotencyKey },
      });
      const data = await res.json();
      if (res.ok && data.employee) {
        setEmployeeId(data.employee.id);
        setEmployee(data.employee);
        router.replace(`/employees/new?id=${encodeURIComponent(data.employee.id)}`);
      } else {
        setError(data.error || t("createFailed"));
      }
      setLoading(false);
    }
    void init();
  }, [resumeId, searchParams, loadEmployee, t, router]);

  function flattenEmployee(emp: Record<string, unknown>) {
    const flat: Record<string, string | boolean | number> = {};
    for (const [k, v] of Object.entries(emp)) {
      if (v == null) continue;
      if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
        flat[k] = v;
      }
    }
    const tax = emp.taxProfile as Record<string, unknown> | null | undefined;
    if (tax && typeof tax === "object") {
      if (typeof tax.taxProvinceCode === "string") flat.taxProvinceCode = tax.taxProvinceCode;
      if (typeof tax.federalTD1ClaimCents === "number") {
        flat.federalTD1ClaimCents = tax.federalTD1ClaimCents;
      }
      if (typeof tax.provincialTD1ClaimCents === "number") {
        flat.provincialTD1ClaimCents = tax.provincialTD1ClaimCents;
      }
    }
    return flat;
  }

  function setField(key: string, value: string | boolean | number | string[]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function setPayType(nextType: string) {
    const payType = (PRIMARY_PAY_TYPES as readonly string[]).includes(nextType)
      ? (nextType as PayType)
      : PayType.HOURLY;
    const cleared = normalizeCompensationForPayType({
      payType,
      hourlyRate: null,
      salaryAmount: null,
      commissionRate: null,
      pieceRate: null,
      perMileRate: null,
      basePayAmount: null,
      defaultRegularHours:
        payType === PayType.HOURLY || payType === PayType.SALARY ? 40 : null,
      overtimeMultiplier: payType === PayType.HOURLY ? DEFAULT_OVERTIME_MULTIPLIER : null,
    });
    setForm((prev) => ({
      ...prev,
      payType: cleared.payType,
      hourlyRate: cleared.hourlyRate ?? "",
      salaryAmount: cleared.salaryAmount ?? "",
      commissionRate: cleared.commissionRate ?? "",
      pieceRate: cleared.pieceRate ?? "",
      perMileRate: cleared.perMileRate ?? "",
      basePayAmount: cleared.basePayAmount ?? "",
      defaultRegularHours: cleared.defaultRegularHours ?? "",
      overtimeMultiplier: cleared.overtimeMultiplier ?? "",
    }));
  }

  function buildStepPayload(step: Step): Record<string, unknown> {
    switch (step) {
      case "personal":
        return {
          firstName: String(form.firstName || ""),
          lastName: String(form.lastName || ""),
          preferredName: form.preferredName ? String(form.preferredName) : null,
          email: form.email ? String(form.email) : null,
          phone: form.phone ? String(form.phone) : null,
          sin: form.sin ? String(form.sin) : null,
          addressLine1: form.addressLine1 ? String(form.addressLine1) : null,
          city: form.city ? String(form.city) : null,
          provinceCode: form.provinceCode ? String(form.provinceCode) : null,
          postalCode: form.postalCode ? String(form.postalCode) : null,
          emergencyContactName: form.emergencyContactName
            ? String(form.emergencyContactName)
            : null,
          emergencyContactPhone: form.emergencyContactPhone
            ? String(form.emergencyContactPhone)
            : null,
        };
      case "employment":
        return {
          status: form.status ? String(form.status) : "ACTIVE",
          positionTitle: form.positionTitle ? String(form.positionTitle) : null,
          department: form.department ? String(form.department) : null,
          employmentType: form.employmentType ? String(form.employmentType) : "FULL_TIME",
          hireDate: form.hireDate ? new Date(String(form.hireDate)).toISOString() : null,
          payrollActive: form.payrollActive !== false,
          payGroupId: form.payGroupId ? String(form.payGroupId) : null,
        };
      case "items":
        return {
          selectedPayCodes: Array.isArray(form.selectedPayCodes)
            ? form.selectedPayCodes.map(String)
            : [],
        };
      case "compensation": {
        const payType = form.payType ? String(form.payType) : "HOURLY";
        const normalized = normalizeCompensationForPayType({
          payType: payType as PayType,
          hourlyRate: form.hourlyRate !== "" && form.hourlyRate != null ? Number(form.hourlyRate) : null,
          salaryAmount:
            form.salaryAmount !== "" && form.salaryAmount != null ? Number(form.salaryAmount) : null,
          commissionRate:
            form.commissionRate !== "" && form.commissionRate != null
              ? Number(form.commissionRate)
              : null,
          pieceRate: form.pieceRate !== "" && form.pieceRate != null ? Number(form.pieceRate) : null,
          perMileRate:
            form.perMileRate !== "" && form.perMileRate != null ? Number(form.perMileRate) : null,
          basePayAmount:
            form.basePayAmount !== "" && form.basePayAmount != null
              ? Number(form.basePayAmount)
              : null,
          defaultRegularHours:
            form.defaultRegularHours !== "" && form.defaultRegularHours != null
              ? Number(form.defaultRegularHours)
              : null,
          overtimeMultiplier:
            form.overtimeMultiplier !== "" && form.overtimeMultiplier != null
              ? Number(form.overtimeMultiplier)
              : payType === "HOURLY"
                ? DEFAULT_OVERTIME_MULTIPLIER
                : null,
        });
        return {
          ...normalized,
          payFrequency: form.payFrequency ? String(form.payFrequency) : null,
          paymentMethod: form.paymentMethod ? String(form.paymentMethod) : null,
        };
      }
      case "tax":
        return {
          taxProvinceCode: form.taxProvinceCode
            ? String(form.taxProvinceCode)
            : form.provinceCode
              ? String(form.provinceCode)
              : null,
          federalTD1ClaimCents: form.federalTD1ClaimCents
            ? Number(form.federalTD1ClaimCents)
            : null,
          provincialTD1ClaimCents: form.provincialTD1ClaimCents
            ? Number(form.provincialTD1ClaimCents)
            : null,
          taxYear: new Date().getFullYear(),
        };
      case "banking":
        return {
          paymentMethod: form.paymentMethod ? String(form.paymentMethod) : null,
          institutionNumber: form.institutionNumber ? String(form.institutionNumber) : null,
          transitNumber: form.transitNumber ? String(form.transitNumber) : null,
          accountNumber: form.accountNumber ? String(form.accountNumber) : null,
        };
      case "vacation":
        return {
          vacationPercent:
            form.vacationPercent !== undefined && String(form.vacationPercent).trim() !== ""
              ? Number(form.vacationPercent)
              : 4,
          vacationPayMethod: form.vacationPayMethod
            ? String(form.vacationPayMethod)
            : "EACH_PAY",
        };
      case "documents":
        return {
          documents: form.documentTitle
            ? [{ title: String(form.documentTitle), category: "GENERAL" }]
            : [],
        };
      default:
        return {};
    }
  }

  async function saveStep(step: Step, advance = false) {
    if (!employeeId) return false;
    setSaving(true);
    setError(null);
    const payload = buildStepPayload(step);
    // Keep form in sync with defaults applied on save (e.g. vacation).
    if (step === "vacation") {
      setForm((prev) => ({
        ...prev,
        vacationPercent: (payload.vacationPercent as number) ?? 4,
        vacationPayMethod: String(payload.vacationPayMethod ?? "EACH_PAY"),
      }));
    }
    if (step === "tax" && !form.taxProvinceCode && form.provinceCode) {
      setForm((prev) => ({
        ...prev,
        taxProvinceCode: String(prev.provinceCode || ""),
      }));
    }
    const res = await apiFetch(`/api/employees/${employeeId}/wizard`, {
      method: "PATCH",
      body: JSON.stringify({ step, payload }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(data.error || t("saveFailed"));
      return false;
    }
    setEmployee(data.employee);
    if (advance && stepIdx < steps.length - 1) setStepIdx((i) => i + 1);
    return true;
  }

  async function saveDraft() {
    await saveStep(currentStep, false);
  }

  async function goNext() {
    // Quick Add still needs hire date + position for finalize — save defaults with personal.
    if (path === "quick" && currentStep === "personal") {
      const personalOk = await saveStep("personal", false);
      if (!personalOk) return;
      const hire =
        String(form.hireDate || "").trim() || new Date().toISOString().slice(0, 10);
      const position =
        String(form.positionTitle || "").trim() || t("defaultPosition");
      setForm((prev) => ({
        ...prev,
        hireDate: hire,
        positionTitle: position,
        status: prev.status || "ACTIVE",
        employmentType: prev.employmentType || "FULL_TIME",
      }));
      const empRes = await apiFetch(`/api/employees/${employeeId}/wizard`, {
        method: "PATCH",
        body: JSON.stringify({
          step: "employment",
          payload: {
            status: "ACTIVE",
            positionTitle: position,
            employmentType: String(form.employmentType || "FULL_TIME"),
            hireDate: new Date(hire).toISOString(),
            payrollActive: true,
            payGroupId: form.payGroupId ? String(form.payGroupId) : null,
          },
        }),
      });
      const empData = await empRes.json().catch(() => ({}));
      if (!empRes.ok) {
        setError(empData.error || t("saveFailed"));
        return;
      }
      setEmployee(empData.employee);
      if (stepIdx < steps.length - 1) setStepIdx((i) => i + 1);
      return;
    }
    await saveStep(currentStep, true);
  }

  async function finalize(addAnother = false) {
    if (!employeeId) return;
    setSaving(true);
    setError(null);
    await saveStep("review", false);
    const res = await apiFetch(`/api/employees/${employeeId}/finalize`, {
      method: "POST",
      body: "{}",
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(data.error || t("finalizeFailed"));
      return;
    }
    if (addAnother) {
      router.push("/employees/new");
      router.refresh();
    } else {
      router.push(`/employees/${employeeId}`);
      router.refresh();
    }
  }

  if (loading) return <p className="muted">{t("loading")}</p>;

  return (
    <section className="stack employee-wizard employee-wizard-light">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <Link href="/employees" className="button-link">
            {t("cancel")}
          </Link>
        }
      />

      <div className="card stack settings-compact-card">
      <div className="wizard-path-toggle" role="group" aria-label={t("pathLabel")}>
        <button
          type="button"
          className="button-secondary button-compact"
          data-active={path === "quick"}
          disabled={saving}
          onClick={() => switchPath("quick")}
        >
          {t("pathQuick")}
        </button>
        <button
          type="button"
          className="button-secondary button-compact"
          data-active={path === "complete"}
          disabled={saving}
          onClick={() => switchPath("complete")}
        >
          {t("pathComplete")}
        </button>
      </div>
      <p className="muted">{path === "quick" ? t("pathQuickHelp") : t("pathCompleteHelp")}</p>
      <p className="muted employee-wizard-step-of">
        {t("stepNamed", {
          current: stepIdx + 1,
          total: steps.length,
          name: t(`steps.${currentStep}`),
        })}
      </p>
      <div
        className="wizard-progress"
        aria-hidden
        style={
          {
            ["--wizard-progress" as string]: `${((stepIdx + 1) / steps.length) * 100}%`,
          } as CSSProperties
        }
      >
        <div
          className="wizard-progress-fill"
          style={{ width: `${((stepIdx + 1) / steps.length) * 100}%` }}
        />
      </div>

      <div className="wizard-panel stack">
        {currentStep === "personal" ? (
          <div className="form-stack-pairs">
            <div className="form-pair-row">
              <FormField label={t("firstName")}>
                <input
                  value={String(form.firstName ?? "")}
                  onChange={(e) => setField("firstName", e.target.value)}
                  required
                />
              </FormField>
              <FormField label={t("lastName")}>
                <input
                  value={String(form.lastName ?? "")}
                  onChange={(e) => setField("lastName", e.target.value)}
                  required
                />
              </FormField>
            </div>
            <div className="form-pair-row">
              <FormField
                label={t("sin")}
                hint={
                  <>
                    <span id="wizard-sin-hint" className="field-hint">
                      {t("sinHint")}
                    </span>
                    {sinSoftInvalid ? (
                      <span id="wizard-sin-warning" className="field-hint field-warn" role="status">
                        {t("sinInvalidSoft")}
                      </span>
                    ) : sinNeedsVerify ? (
                      <span id="wizard-sin-warning" className="field-hint field-warn" role="status">
                        {t("sinVerificationWarning")}
                      </span>
                    ) : null}
                  </>
                }
              >
                <input
                  value={String(form.sin ?? "")}
                  onChange={(e) => setField("sin", e.target.value)}
                  placeholder={t("sinPlaceholder")}
                  autoComplete="off"
                  aria-describedby="wizard-sin-hint wizard-sin-warning"
                />
              </FormField>
              <FormField label={t("email")}>
                <input
                  type="email"
                  value={String(form.email ?? "")}
                  onChange={(e) => setField("email", e.target.value)}
                />
              </FormField>
            </div>
            <div className="form-pair-row">
              <FormField label={t("province")}>
                <select
                  value={String(form.provinceCode ?? "")}
                  onChange={(e) => setField("provinceCode", e.target.value)}
                >
                  <option value="">{t("selectProvince")}</option>
                  {PROVINCES.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </FormField>
              {path === "quick" ? (
                <FormField label={t("position")}>
                  <input
                    value={String(form.positionTitle ?? "")}
                    onChange={(e) => setField("positionTitle", e.target.value)}
                    placeholder={t("defaultPosition")}
                  />
                </FormField>
              ) : (
                <div />
              )}
            </div>
            {path === "quick" ? (
              <div className="form-pair-row">
                <FormField label={t("hireDate")}>
                  <input
                    type="date"
                    value={String(form.hireDate ?? "").slice(0, 10)}
                    onChange={(e) => setField("hireDate", e.target.value)}
                  />
                </FormField>
              </div>
            ) : null}
          </div>
        ) : null}

        {currentStep === "employment" ? (
          <div className="form-grid form-grid-compact">
            <label>
              {t("position")}
              <input
                value={String(form.positionTitle ?? "")}
                onChange={(e) => setField("positionTitle", e.target.value)}
              />
            </label>
            <label>
              {t("employmentType")}
              <select
                value={String(form.employmentType ?? "FULL_TIME")}
                onChange={(e) => setField("employmentType", e.target.value)}
              >
                {["FULL_TIME", "PART_TIME", "CASUAL", "CONTRACT"].map((v) => (
                  <option key={v} value={v}>
                    {tOptions(`employmentType.${v}`)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("hireDate")}
              <input
                type="date"
                value={String(form.hireDate ?? "").slice(0, 10)}
                onChange={(e) => setField("hireDate", e.target.value)}
              />
            </label>
            <label>
              {t("status")}
              <select
                value={String(form.status ?? "ACTIVE")}
                onChange={(e) => setField("status", e.target.value)}
              >
                {["ACTIVE", "ONBOARDING", "SEASONAL"].map((v) => (
                  <option key={v} value={v}>
                    {tOptions(`employeeStatus.${v}`)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("payGroup")}
              <select
                value={String(form.payGroupId ?? "")}
                onChange={(e) => setField("payGroupId", e.target.value)}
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
          </div>
        ) : null}

        {currentStep === "compensation" ? (
          <div className="form-grid form-grid-compact">
            <label>
              {t("payType")}
              <select
                value={String(form.payType ?? "HOURLY")}
                onChange={(e) => setPayType(e.target.value)}
              >
                {PRIMARY_PAY_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {tOptions(`payType.${v}`)}
                  </option>
                ))}
              </select>
            </label>
            {usesHourlyFields(String(form.payType ?? "HOURLY")) ? (
              <>
                <label>
                  {t("hourlyRate")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={String(form.hourlyRate ?? "")}
                    onChange={(e) => {
                      const hourlyRate = e.target.value;
                      const multiplier =
                        form.overtimeMultiplier !== "" && form.overtimeMultiplier != null
                          ? Number(form.overtimeMultiplier)
                          : DEFAULT_OVERTIME_MULTIPLIER;
                      setForm((prev) => ({
                        ...prev,
                        hourlyRate,
                        overtimeMultiplier: multiplier,
                      }));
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
                        form.hourlyRate !== "" && form.hourlyRate != null
                          ? Number(form.hourlyRate)
                          : null,
                        form.overtimeMultiplier !== "" && form.overtimeMultiplier != null
                          ? Number(form.overtimeMultiplier)
                          : DEFAULT_OVERTIME_MULTIPLIER,
                      ) ?? ""
                    }
                    onChange={(e) => {
                      const ot = e.target.value ? Number(e.target.value) : null;
                      const hourly =
                        form.hourlyRate !== "" && form.hourlyRate != null
                          ? Number(form.hourlyRate)
                          : null;
                      if (ot != null && hourly != null && hourly > 0) {
                        setField(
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
                    value={String(form.defaultRegularHours ?? "40")}
                    onChange={(e) => setField("defaultRegularHours", e.target.value)}
                  />
                </label>
              </>
            ) : null}
            {usesSalaryFields(String(form.payType ?? "HOURLY")) ? (
              <>
                <label>
                  {t("salaryAmount")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={String(form.salaryAmount ?? "")}
                    onChange={(e) => setField("salaryAmount", e.target.value)}
                  />
                </label>
                <label>
                  {t("standardHours")}
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    value={String(form.defaultRegularHours ?? "40")}
                    onChange={(e) => setField("defaultRegularHours", e.target.value)}
                  />
                  <span className="field-hint">{t("standardHoursHint")}</span>
                </label>
              </>
            ) : null}
            {usesCommissionFields(String(form.payType ?? "HOURLY")) ? (
              <>
                <label>
                  {t("commissionRate")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={String(form.commissionRate ?? "")}
                    onChange={(e) => setField("commissionRate", e.target.value)}
                  />
                  <span className="field-hint">{t("commissionRateHint")}</span>
                </label>
                <label>
                  {t("basePayAmount")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={String(form.basePayAmount ?? "")}
                    onChange={(e) => setField("basePayAmount", e.target.value)}
                  />
                </label>
              </>
            ) : null}
            {usesPerMileFields(String(form.payType ?? "HOURLY")) ? (
              <label>
                {t("perMileRate")}
                <input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={String(form.perMileRate ?? "")}
                  onChange={(e) => setField("perMileRate", e.target.value)}
                />
              </label>
            ) : null}
            {usesPieceFields(String(form.payType ?? "HOURLY")) ? (
              <label>
                {t("pieceRate")}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={String(form.pieceRate ?? "")}
                  onChange={(e) => setField("pieceRate", e.target.value)}
                />
              </label>
            ) : null}
          </div>
        ) : null}

        {currentStep === "tax" ? (
          <div className="form-grid form-grid-compact">
            <p className="muted" style={{ gridColumn: "1 / -1" }}>
              {t("taxNote")}
            </p>
            <label>
              {t("taxProvince")}
              <select
                value={String(form.taxProvinceCode ?? form.provinceCode ?? "")}
                onChange={(e) => setField("taxProvinceCode", e.target.value)}
              >
                {PROVINCES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("federalTd1")}
              <input
                type="number"
                min="0"
                value={String(form.federalTD1ClaimCents ?? "0")}
                onChange={(e) => setField("federalTD1ClaimCents", e.target.value)}
              />
            </label>
            <label>
              {t("provincialTd1")}
              <input
                type="number"
                min="0"
                value={String(form.provincialTD1ClaimCents ?? "0")}
                onChange={(e) => setField("provincialTD1ClaimCents", e.target.value)}
              />
            </label>
          </div>
        ) : null}

        {currentStep === "banking" ? (
          <div className="form-grid form-grid-compact">
            <label>
              {t("institutionNumber")}
              <input
                maxLength={3}
                value={String(form.institutionNumber ?? "")}
                onChange={(e) => setField("institutionNumber", e.target.value)}
              />
            </label>
            <label>
              {t("transitNumber")}
              <input
                maxLength={5}
                value={String(form.transitNumber ?? "")}
                onChange={(e) => setField("transitNumber", e.target.value)}
              />
            </label>
            <label>
              {t("accountNumber")}
              <input
                value={String(form.accountNumber ?? "")}
                onChange={(e) => setField("accountNumber", e.target.value)}
                autoComplete="off"
              />
              <span className="field-hint">{t("accountHint")}</span>
            </label>
          </div>
        ) : null}

        {currentStep === "vacation" ? (
          <div className="form-grid form-grid-compact">
            <label>
              {t("vacationPercent")}
              <input
                type="number"
                min="0"
                max="100"
                step="0.001"
                value={String(form.vacationPercent ?? "4")}
                onChange={(e) => setField("vacationPercent", e.target.value)}
              />
            </label>
            <label>
              {t("vacationPayMethod")}
              <select
                value={String(form.vacationPayMethod ?? "EACH_PAY")}
                onChange={(e) => setField("vacationPayMethod", e.target.value)}
              >
                <option value="EACH_PAY">{t("vacationEachPay")}</option>
                <option value="RETAINED">{t("vacationRetained")}</option>
              </select>
            </label>
          </div>
        ) : null}

        {currentStep === "documents" ? (
          <>
            <p className="muted">{t("documentsNote")}</p>
            <label>
              {t("documentTitle")}
              <input
                value={String(form.documentTitle ?? "")}
                onChange={(e) => setField("documentTitle", e.target.value)}
              />
            </label>
          </>
        ) : null}

        {currentStep === "items" ? (
          <div className="stack">
            <p className="muted">{t("itemsHelp")}</p>
            {catalogLabels.length === 0 ? (
              <p className="muted">{t("itemsEmpty")}</p>
            ) : (
              <div className="payroll-add-grid">
                {catalogLabels.map((item) => {
                  const selected = Array.isArray(form.selectedPayCodes)
                    ? form.selectedPayCodes.includes(item.code)
                    : false;
                  return (
                    <label key={item.code} className="payroll-add-tile" data-selected={selected}>
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={(e) => {
                          const prev = Array.isArray(form.selectedPayCodes)
                            ? [...form.selectedPayCodes]
                            : [];
                          const next = e.target.checked
                            ? [...prev, item.code]
                            : prev.filter((c) => c !== item.code);
                          setForm((f) => ({ ...f, selectedPayCodes: next }));
                        }}
                      />
                      <span className="payroll-add-check" aria-hidden />
                      <span className="payroll-add-copy">
                        <strong>{item.label}</strong>
                        <span className="muted">{item.kind}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {currentStep === "review" ? (
          <div className="review-summary stack">
            <p>{t("reviewIntro")}</p>
            {missingItems.length > 0 ? (
              <div className="stack review-missing">
                <p className="field-warn">{t("missingRequiredTitle")}</p>
                <ul className="review-missing-list">
                  {missingItems.map((item) => (
                    <li key={item.key}>
                      <button
                        type="button"
                        className="button-link"
                        onClick={() => goToStep(item.step)}
                      >
                        {t(`missing.${item.key}`)}
                      </button>
                      {item.warning ? (
                        <span className="field-hint field-warn">
                          {" "}
                          — {t("sinVerificationWarning")}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="muted">{t("reviewComplete")}</p>
            )}
            <dl className="review-dl">
              <dt>{t("firstName")}</dt>
              <dd>{String(form.firstName ?? "—")}</dd>
              <dt>{t("lastName")}</dt>
              <dd>{String(form.lastName ?? "—")}</dd>
              <dt>{t("position")}</dt>
              <dd>{String(form.positionTitle ?? "—")}</dd>
              <dt>{t("payType")}</dt>
              <dd>
                {tOptions(`payType.${String(form.payType ?? "HOURLY")}`)}
              </dd>
              <dt>{t("sin")}</dt>
              <dd>
                {employee?.sinMasked ? String(employee.sinMasked) : t("maskedPending")}
                {sinNeedsVerify ? (
                  <span className="field-hint field-warn"> {t("sinVerificationWarning")}</span>
                ) : null}
              </dd>
            </dl>
          </div>
        ) : null}

        {error ? <p className="field-error">{error}</p> : null}
      </div>

      <div className="wizard-actions">
        <button
          type="button"
          className="button-secondary"
          disabled={stepIdx === 0 || saving}
          onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
        >
          {t("back")}
        </button>
        <button type="button" className="button-secondary" disabled={saving} onClick={saveDraft}>
          {t("saveDraft")}
        </button>
        {currentStep !== "review" ? (
          <button type="button" className="button-primary" disabled={saving} onClick={goNext}>
            {t("next")}
          </button>
        ) : (
          <>
            <button
              type="button"
              className="button-primary"
              disabled={saving}
              onClick={() => finalize(false)}
            >
              {t("createEmployee")}
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={saving}
              onClick={() => finalize(true)}
            >
              {t("createAndAnother")}
            </button>
          </>
        )}
      </div>
      </div>
    </section>
  );
}
