"use client";

import { useTranslations } from "next-intl";
import { FormEvent } from "react";
import {
  EI_RATE_CATEGORIES,
  PAYMENT_METHODS,
  PAYROLL_FREQUENCIES,
  REMITTER_TYPES,
} from "@/lib/payroll-options";

export type PayrollFoundationState = {
  payrollFrequency?: string | null;
  defaultPaymentMethod?: string | null;
  remittanceFrequency?: string | null;
  cppEnabled?: boolean;
  cpp2Enabled?: boolean;
  cppAgeExemption?: boolean;
  eiEnabled?: boolean;
  eiRateCategory?: string | null;
  eiOwnerFamilyExemption?: boolean;
  remitterType?: string | null;
  autoRunEnabled?: boolean;
  autoRunDaysBefore?: number | null;
};

type Props = {
  foundation: PayrollFoundationState;
  saving: boolean;
  onChange: (patch: Partial<PayrollFoundationState>) => void;
  onSave: (event: FormEvent) => void;
};

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  enabledLabel,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  enabledLabel: string;
}) {
  return (
    <div className="settings-toggle-row">
      <div>
        <strong>{label}</strong>
        {description ? <p className="muted settings-toggle-hint">{description}</p> : null}
      </div>
      <label className="settings-switch">
        <span className="settings-switch-label" data-on={checked}>
          {checked ? enabledLabel : ""}
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="settings-switch-track" aria-hidden />
      </label>
    </div>
  );
}

function nextAutoRunPreview(daysBefore: number) {
  const out: { runLabel: string; payLabel: string }[] = [];
  const base = new Date();
  // Preview bi-weekly cadence from the next Friday pay date.
  const pay = new Date(base);
  pay.setDate(pay.getDate() + ((5 - pay.getDay() + 7) % 7 || 7));
  for (let i = 0; i < 3; i += 1) {
    const payDate = new Date(pay);
    payDate.setDate(pay.getDate() + i * 14);
    const runDate = new Date(payDate);
    runDate.setDate(payDate.getDate() - daysBefore);
    out.push({
      runLabel: runDate.toLocaleDateString("en-CA", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      payLabel: payDate.toLocaleDateString("en-CA", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    });
  }
  return out;
}

export function CompanyPayrollFoundationSection({
  foundation,
  saving,
  onChange,
  onSave,
}: Props) {
  const t = useTranslations("company");
  const tWizard = useTranslations("wizard");
  const tOptions = useTranslations("options");

  const cppEnabled = foundation.cppEnabled !== false;
  const eiEnabled = foundation.eiEnabled !== false;
  const remitterType = foundation.remitterType || "REGULAR";
  const daysBefore = foundation.autoRunDaysBefore ?? 2;
  const autoRuns = nextAutoRunPreview(daysBefore);
  const freqLabel = (() => {
    const found = PAYROLL_FREQUENCIES.find(
      (f) => f.value === (foundation.payrollFrequency || "BIWEEKLY"),
    );
    return found ? tOptions(found.labelKey) : tOptions("freqBiweekly");
  })();

  return (
    <form className="settings-compact stack" onSubmit={onSave}>
      <section className="card stack settings-compact-card">
        <header className="settings-card-head">
          <div>
            <h2>{t("tabs.payrollSettings")}</h2>
            <p className="muted">{t("payrollDefaultsHelp")}</p>
          </div>
        </header>
        <div className="form-grid form-grid-compact">
          <label>
            {tWizard("payrollFrequency")}
            <select
              value={foundation.payrollFrequency || "BIWEEKLY"}
              onChange={(e) => onChange({ payrollFrequency: e.target.value })}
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
              onChange={(e) => onChange({ defaultPaymentMethod: e.target.value })}
            >
              {PAYMENT_METHODS.map((o) => (
                <option key={o.value} value={o.value}>
                  {tOptions(o.labelKey)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="card stack settings-compact-card">
        <header className="settings-card-head">
          <div>
            <h2>{t("cppTitle")}</h2>
            <p className="muted">{t("cppEiHelp")}</p>
          </div>
          <span className={`badge ${cppEnabled ? "ok" : "neutral"}`}>
            {cppEnabled ? t("enabled") : t("disabled")}
          </span>
        </header>
        <ToggleRow
          label={t("cppMaster")}
          description={t("cppMasterHint")}
          checked={cppEnabled}
          enabledLabel={t("enabled")}
          onChange={(value) => onChange({ cppEnabled: value })}
        />
        <ToggleRow
          label={t("cpp2")}
          description={t("cpp2Hint")}
          checked={foundation.cpp2Enabled !== false}
          enabledLabel={t("enabled")}
          onChange={(value) => onChange({ cpp2Enabled: value })}
        />
        <ToggleRow
          label={t("cppAgeExemption")}
          description={t("cppAgeExemptionHint")}
          checked={foundation.cppAgeExemption !== false}
          enabledLabel={t("enabled")}
          onChange={(value) => onChange({ cppAgeExemption: value })}
        />
      </section>

      <section className="card stack settings-compact-card">
        <header className="settings-card-head">
          <div>
            <h2>{t("eiTitle")}</h2>
          </div>
          <span className={`badge ${eiEnabled ? "ok" : "neutral"}`}>
            {eiEnabled ? t("enabled") : t("disabled")}
          </span>
        </header>
        <ToggleRow
          label={t("eiMaster")}
          description={t("eiMasterHint")}
          checked={eiEnabled}
          enabledLabel={t("enabled")}
          onChange={(value) => onChange({ eiEnabled: value })}
        />
        <div className="form-grid form-grid-compact">
          <label>
            {t("eiRateCategory")}
            <select
              value={foundation.eiRateCategory || "STANDARD"}
              onChange={(e) => onChange({ eiRateCategory: e.target.value })}
            >
              {EI_RATE_CATEGORIES.map((o) => (
                <option key={o.value} value={o.value}>
                  {tOptions(o.labelKey)}
                </option>
              ))}
            </select>
          </label>
          <div className="settings-inline-toggle">
            <ToggleRow
              label={t("eiOwnerFamily")}
              description={t("eiOwnerFamilyHint")}
              checked={Boolean(foundation.eiOwnerFamilyExemption)}
              enabledLabel={t("enabled")}
              onChange={(value) => onChange({ eiOwnerFamilyExemption: value })}
            />
          </div>
        </div>
      </section>

      <section className="card stack settings-compact-card settings-remitter-card">
        <header className="settings-card-head">
          <div>
            <h2>{t("remitterTitle")}</h2>
            <p className="muted">{t("remitterHelp")}</p>
          </div>
        </header>
        <div className="remitter-grid" role="radiogroup" aria-label={t("remitterTitle")}>
          {REMITTER_TYPES.map((opt) => {
            const selected = remitterType === opt.value;
            return (
              <label
                key={opt.value}
                className="remitter-tile"
                data-selected={selected}
              >
                <input
                  type="radio"
                  name="remitterType"
                  value={opt.value}
                  checked={selected}
                  onChange={() =>
                    onChange({
                      remitterType: opt.value,
                      remittanceFrequency:
                        opt.value === "QUARTERLY" ? "QUARTERLY" : "MONTHLY",
                    })
                  }
                />
                <span className="remitter-tile-title">{tOptions(opt.labelKey)}</span>
                <span className="remitter-tile-hint">{tOptions(opt.hintKey)}</span>
              </label>
            );
          })}
        </div>
        <p className="settings-callout" role="status">
          {t("remitterSelectedNote", {
            type: tOptions(
              REMITTER_TYPES.find((r) => r.value === remitterType)?.labelKey ||
                "remitterRegular",
            ),
          })}
        </p>
      </section>

      <section className="card stack settings-compact-card">
        <header className="settings-card-head">
          <div>
            <h2>{t("autoRunFor", { group: freqLabel })}</h2>
            <p className="muted">{t("autoRunHelp")}</p>
          </div>
          <label className="settings-switch">
            <span className="settings-switch-label" data-on={Boolean(foundation.autoRunEnabled)}>
              {foundation.autoRunEnabled ? t("on") : ""}
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={Boolean(foundation.autoRunEnabled)}
              onChange={(e) => onChange({ autoRunEnabled: e.target.checked })}
            />
            <span className="settings-switch-track" aria-hidden />
          </label>
        </header>
        <p className="muted">{t("autoRunBody")}</p>
        <label className="settings-inline-field">
          {t("autoRunWhen")}
          <select
            value={String(daysBefore)}
            onChange={(e) => onChange({ autoRunDaysBefore: Number(e.target.value) })}
            disabled={!foundation.autoRunEnabled}
          >
            <option value="1">{t("autoRunDays", { count: 1 })}</option>
            <option value="2">{t("autoRunDays", { count: 2 })}</option>
            <option value="3">{t("autoRunDays", { count: 3 })}</option>
          </select>
        </label>
        <div className="auto-run-preview">
          <h3>{t("autoRunNext")}</h3>
          <ul>
            {autoRuns.map((row) => (
              <li key={`${row.runLabel}-${row.payLabel}`}>
                <div>
                  <strong>{row.runLabel}</strong>
                  <span className="muted">{t("autoRunPayDate", { date: row.payLabel })}</span>
                </div>
                <span className="muted">{t("autoRunEstimate")}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="settings-callout settings-callout-soft" role="note">
          {t("autoRunNotify", { count: daysBefore })}
        </p>
      </section>

      <div className="settings-save-row">
        <button type="submit" className="button-primary" disabled={saving}>
          {t("save")}
        </button>
      </div>
    </form>
  );
}
