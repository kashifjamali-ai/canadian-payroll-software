"use client";

import { useTranslations } from "next-intl";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type RefObject,
} from "react";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover } from "@/components/ui/popover";
import { apiFetch } from "@/lib/auth/fetch";
import { commissionRateAsPercentPoints } from "@/lib/payroll/commission";
import { mockGrossPreview, mockStatutoryPreview } from "@/lib/payroll/mock-calc";
import {
  vacationAccruedForPeriod,
  vacationPayoutForPeriod,
} from "@/lib/payroll/vacation-pay";
import { PAYROLL_FREQUENCIES } from "@/lib/payroll-options";
import { PAYROLL_WIZARD_STEPS } from "@/lib/payroll/wizard-state";
import type { PayLineItem } from "@/lib/payroll/pay-codes";

type EmployeeRow = {
  id: string;
  name: string;
  payType: string;
  hourlyRate: number | null;
  salaryAmount: number | null;
  defaultRegularHours: number | null;
  paymentMethod?: string | null;
  payGroupId?: string | null;
};

type PayGroupRow = {
  id: string;
  name: string;
  frequency: string;
  employeeCount: number;
};

type PayItem = {
  employeeId: string;
  name: string;
  payType: string;
  hourlyRate: number;
  salaryAmount: number;
  perMileRate?: number | null;
  pieceRate?: number | null;
  commissionRate?: number | null;
  basePayAmount?: number | null;
  defaultRegularHours: number | null;
  overtimeMultiplier?: number;
  regularHours: number;
  overtimeHours: number;
  vacationHours: number;
  statHolidayHours: number;
  miles?: number;
  pieceUnits?: number;
  bonusAmount: number;
  commissionAmount: number;
  vacationPayout: number;
  otherIncome: number;
  deductionAmount: number;
  benefitAmount: number;
  salaryPeriodAmount: number | null;
  lineItems: PayLineItem[];
  grossPreview: number | null;
  vacationPercent?: number | null;
  vacationPayMethod?: string | null;
  vacationRunningBalance?: number | null;
};

type WizardPayload = {
  payRun: {
    id: string;
    status: string;
    version?: number;
    locked?: boolean;
    payrollNumber?: string | null;
    payPeriod: {
      label: string;
      startDate: string;
      endDate: string;
      payDate: string;
    };
  };
  wizard: {
    step: number;
    maxReachedStep: number;
    payGroupId?: string | null;
    payFrequency: string;
    selectedEmployeeIds: string[];
    excludedEmployeeIds?: string[];
    changeRequestNote?: string | null;
    locked: boolean;
  };
  payGroups?: PayGroupRow[];
  remittance?: {
    remitterType: string;
    ruleKey: string;
    dueDate: string;
    amount: number;
    estimateOnly?: boolean;
  };
  employees: EmployeeRow[];
  eligibility?: {
    includedCount: number;
    activeCount: number;
    excluded: Array<{
      id: string;
      name: string;
      reason: "draft" | "missing_pay_group" | "other_pay_group" | "payroll_inactive" | "not_active";
      payGroupName?: string | null;
      missingChecklist?: Array<{ code: string; labelKey: string; fixHref: string }>;
    }>;
  };
  items: PayItem[];
  /** YTD estimates including the current period (mock statutory). */
  ytdByEmployeeId?: Record<
    string,
    { grossPay: number; cpp: number; ei: number; tax: number; netPay: number; calendarYear: number }
  >;
  totals: {
    gross: number;
    cpp: number;
    ei: number;
    tax: number;
    net: number;
    employerCost: number;
    employeeCount: number;
    estimateOnly: boolean;
  };
  warnings: Array<{
    code: string;
    message?: string;
    employeeId?: string;
    employeeName?: string;
  }>;
  errors: Array<{
    code: string;
    message: string;
    employeeId?: string;
    employeeName?: string;
  }>;
  validationOk?: boolean;
  finished?: boolean;
};

type ColumnDef = {
  id: string;
  group: "income" | "deduction";
  labelKey: string;
  hintKey: string;
  /** Scalar field on PayItem, if any */
  field?: keyof PayItem;
  /** Deduction / extra income stored as a line item */
  lineCode?: string;
  lineKind?: "INCOME" | "DEDUCTION" | "BENEFIT";
  isHours?: boolean;
};

const ADDABLE_COLUMNS: ColumnDef[] = [
  {
    id: "overtimeHours",
    group: "income",
    labelKey: "extraOvertime",
    hintKey: "hintOvertime",
    field: "overtimeHours",
    isHours: true,
  },
  {
    id: "vacationHours",
    group: "income",
    labelKey: "extraVacation",
    hintKey: "hintVacation",
    field: "vacationHours",
    isHours: true,
  },
  {
    id: "statHolidayHours",
    group: "income",
    labelKey: "extraStatHoliday",
    hintKey: "hintStatHoliday",
    field: "statHolidayHours",
    isHours: true,
  },
  { id: "bonusAmount", group: "income", labelKey: "extraBonus", hintKey: "hintBonus", field: "bonusAmount" },
  // Commission is not an addable extra column — COMMISSION employees enter sales
  // in the Quantity field. Stray commissionAmount values must not surface a column.
  {
    id: "otherIncome",
    group: "income",
    labelKey: "extraAllowance",
    hintKey: "hintAllowance",
    field: "otherIncome",
  },
  {
    id: "benefitAmount",
    group: "income",
    labelKey: "extraBenefit",
    hintKey: "hintBenefit",
    field: "benefitAmount",
  },
  {
    id: "ded_RRSP",
    group: "deduction",
    labelKey: "dedRrsp",
    hintKey: "hintRrsp",
    lineCode: "RRSP",
    lineKind: "DEDUCTION",
  },
  {
    id: "ded_UNION",
    group: "deduction",
    labelKey: "dedUnion",
    hintKey: "hintUnion",
    lineCode: "UNION",
    lineKind: "DEDUCTION",
  },
  {
    id: "ded_ADVANCE",
    group: "deduction",
    labelKey: "dedAdvance",
    hintKey: "hintAdvance",
    lineCode: "ADVANCE",
    lineKind: "DEDUCTION",
  },
  {
    id: "ded_OTHER",
    group: "deduction",
    labelKey: "dedOther",
    hintKey: "hintOtherDed",
    lineCode: "OTHER_DED",
    lineKind: "DEDUCTION",
  },
];

function money(n: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);
}

function formatDate(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function newLineId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `line-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function deductionTotal(row: PayItem) {
  const fromLines = (row.lineItems || [])
    .filter((l) => l.kind === "DEDUCTION")
    .reduce((s, l) => s + Number(l.amount || 0), 0);
  return fromLines > 0 ? fromLines : Number(row.deductionAmount || 0);
}

function displayRate(row: PayItem) {
  if (row.payType === "SALARY") return row.salaryAmount || 0;
  if (row.payType === "PER_MILE") return row.perMileRate || 0;
  if (row.payType === "PIECEWORK") return row.pieceRate || 0;
  if (row.payType === "COMMISSION") return commissionRateAsPercentPoints(row.commissionRate);
  return row.hourlyRate || 0;
}

function formatRateCell(row: PayItem, locale: string) {
  if (row.payType === "COMMISSION") {
    const pct = displayRate(row);
    return pct > 0 ? `${pct}%` : "—";
  }
  return money(displayRate(row), locale);
}

function primaryFieldMeta(row: PayItem): {
  field: "regularHours" | "salaryPeriodAmount" | "miles" | "pieceUnits" | "commissionAmount";
  labelKey: "hours" | "salaryAmount" | "miles" | "pieceUnits" | "salesAmount";
  step: number;
  value: number;
  /** Salary has no quantity input — period pay is shown in Rate. */
  hasQuantity: boolean;
} {
  if (row.payType === "SALARY") {
    return {
      field: "salaryPeriodAmount",
      labelKey: "salaryAmount",
      step: 0.01,
      value: row.salaryPeriodAmount ?? 0,
      hasQuantity: false,
    };
  }
  if (row.payType === "PER_MILE") {
    return {
      field: "miles",
      labelKey: "miles",
      step: 0.1,
      value: row.miles ?? 0,
      hasQuantity: true,
    };
  }
  if (row.payType === "PIECEWORK") {
    return {
      field: "pieceUnits",
      labelKey: "pieceUnits",
      step: 0.1,
      value: row.pieceUnits ?? 0,
      hasQuantity: true,
    };
  }
  if (row.payType === "COMMISSION") {
    // Sales amount for the period; gross = base + rate % × sales.
    return {
      field: "commissionAmount",
      labelKey: "salesAmount",
      step: 0.01,
      value: row.commissionAmount || 0,
      hasQuantity: true,
    };
  }
  return {
    field: "regularHours",
    labelKey: "hours",
    step: 0.25,
    value: row.regularHours,
    hasQuantity: true,
  };
}

/** Extra columns must not duplicate the row's own quantity field. */
function isPrimaryQuantityColumn(row: PayItem, col: ColumnDef) {
  return row.payType === "COMMISSION" && col.field === "commissionAmount";
}

function baseEarningsBeforeVacation(row: PayItem) {
  return mockGrossPreview({
    payType: row.payType,
    hourlyRate: row.hourlyRate,
    salaryAmount: row.salaryAmount,
    perMileRate: row.perMileRate,
    pieceRate: row.pieceRate,
    pieceUnits: row.pieceUnits,
    miles: row.miles,
    basePayAmount: row.basePayAmount,
    commissionRate: row.commissionRate,
    salaryPeriodAmount: row.salaryPeriodAmount,
    regularHours: row.regularHours,
    overtimeHours: row.overtimeHours,
    vacationHours: row.vacationHours,
    statHolidayHours: row.statHolidayHours,
    bonusAmount: row.bonusAmount,
    commissionAmount: row.commissionAmount,
    vacationPayout: 0,
    otherIncome: row.otherIncome,
    deductionAmount: 0,
    benefitAmount: row.benefitAmount,
    overtimeMultiplier: row.overtimeMultiplier ?? 1.5,
  });
}

function vacationBreakdown(row: PayItem) {
  const base = baseEarningsBeforeVacation(row);
  const method = row.vacationPayMethod;
  const payout = vacationPayoutForPeriod({
    method,
    vacationPercent: row.vacationPercent,
    baseEarnings: base,
  });
  const accrued = vacationAccruedForPeriod({
    method,
    vacationPercent: row.vacationPercent,
    baseEarnings: base,
  });
  return {
    method,
    percent: row.vacationPercent ?? null,
    payout,
    accrued,
    runningBalance: Number(row.vacationRunningBalance || 0) + accrued,
  };
}

function recomputeGross(row: PayItem) {
  // Gross is earnings before voluntary deductions (RRSP, etc.).
  // EACH_PAY vacation is included in gross; RETAINED accrues outside gross.
  const base = baseEarningsBeforeVacation(row);
  const payout = vacationPayoutForPeriod({
    method: row.vacationPayMethod,
    vacationPercent: row.vacationPercent,
    baseEarnings: base,
  });
  return mockGrossPreview({
    payType: row.payType,
    hourlyRate: row.hourlyRate,
    salaryAmount: row.salaryAmount,
    perMileRate: row.perMileRate,
    pieceRate: row.pieceRate,
    pieceUnits: row.pieceUnits,
    miles: row.miles,
    basePayAmount: row.basePayAmount,
    commissionRate: row.commissionRate,
    salaryPeriodAmount: row.salaryPeriodAmount,
    regularHours: row.regularHours,
    overtimeHours: row.overtimeHours,
    vacationHours: row.vacationHours,
    statHolidayHours: row.statHolidayHours,
    bonusAmount: row.bonusAmount,
    commissionAmount: row.commissionAmount,
    vacationPayout: payout,
    otherIncome: row.otherIncome,
    deductionAmount: 0,
    benefitAmount: row.benefitAmount,
    overtimeMultiplier: row.overtimeMultiplier ?? 1.5,
  });
}

function employeeNet(row: PayItem) {
  const gross = row.grossPreview ?? recomputeGross(row);
  const statutory = mockStatutoryPreview(gross);
  return Math.max(0, Math.round((statutory.netPay - deductionTotal(row) + Number.EPSILON) * 100) / 100);
}

function getColumnValue(row: PayItem, col: ColumnDef) {
  if (col.field) return Number(row[col.field] || 0);
  if (col.lineCode) {
    const line = (row.lineItems || []).find((l) => l.code === col.lineCode);
    return Number(line?.amount || 0);
  }
  return 0;
}

function setColumnValue(row: PayItem, col: ColumnDef, value: number): PayItem {
  if (col.field) {
    return { ...row, [col.field]: value } as PayItem;
  }
  if (col.lineCode && col.lineKind) {
    const lines = [...(row.lineItems || [])];
    const idx = lines.findIndex((l) => l.code === col.lineCode);
    if (value <= 0) {
      if (idx >= 0) lines.splice(idx, 1);
    } else if (idx >= 0) {
      lines[idx] = { ...lines[idx]!, amount: value };
    } else {
      lines.push({
        id: newLineId(),
        kind: col.lineKind,
        code: col.lineCode,
        label: col.lineCode,
        amount: value,
      });
    }
    const deductionAmount = lines
      .filter((l) => l.kind === "DEDUCTION")
      .reduce((s, l) => s + Number(l.amount || 0), 0);
    return { ...row, lineItems: lines, deductionAmount };
  }
  return row;
}

function columnsNeededFromItems(rows: PayItem[]) {
  const needed = new Set<string>();
  for (const row of rows) {
    for (const col of ADDABLE_COLUMNS) {
      // Don't surface Commission as a global extra just because a COMMISSION
      // employee's quantity field uses commissionAmount.
      if (isPrimaryQuantityColumn(row, col)) continue;
      if (getColumnValue(row, col) > 0) needed.add(col.id);
    }
  }
  return needed;
}

export function PayrollWizardClient({ locale }: { locale: string }) {
  const t = useTranslations("payrollWizard");
  const tOptions = useTranslations("options");
  const tReview = useTranslations("payrollReview");
  const tEmployeesMissing = useTranslations("employees.missingChecklist");
  const router = useRouter();
  const searchParams = useSearchParams();
  const stepParam = Number(searchParams.get("step") || 0);

  const [payload, setPayload] = useState<WizardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [previewReady, setPreviewReady] = useState(false);

  const [payGroupId, setPayGroupId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [items, setItems] = useState<PayItem[]>([]);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set());
  const [menuOpen, setMenuOpen] = useState(false);
  /** Multi-expand pay details on Review (no modal). */
  const [expandedDetailIds, setExpandedDetailIds] = useState<Set<string>>(new Set());
  const [finished, setFinished] = useState(false);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [changeNote, setChangeNote] = useState("");
  const [periodDraft, setPeriodDraft] = useState({
    startDate: "",
    endDate: "",
    payDate: "",
  });
  const [periodWarning, setPeriodWarning] = useState<string | null>(null);
  const [flagExpandedId, setFlagExpandedId] = useState<string | null>(null);

  function toInputDate(iso: string) {
    return iso.slice(0, 10);
  }

  function toApiDate(date: string) {
    return new Date(`${date}T12:00:00.000Z`).toISOString();
  }

  const applyPayload = useCallback((data: WizardPayload) => {
    setPayload(data);
    setPayGroupId(data.wizard.payGroupId ?? null);
    setSelected(new Set(data.wizard.selectedEmployeeIds || []));
    setExcluded(new Set(data.wizard.excludedEmployeeIds || []));
    if (data.payRun?.payPeriod) {
      setPeriodDraft({
        startDate: data.payRun.payPeriod.startDate.slice(0, 10),
        endDate: data.payRun.payPeriod.endDate.slice(0, 10),
        payDate: data.payRun.payPeriod.payDate.slice(0, 10),
      });
    }
    if (data.wizard.changeRequestNote) setChangeNote(data.wizard.changeRequestNote);
    const rows = (data.items || []).map((row) => {
      const normalized: PayItem = {
        ...row,
        lineItems: Array.isArray(row.lineItems) ? row.lineItems : [],
        grossPreview: 0,
      };
      normalized.grossPreview = recomputeGross(normalized);
      return normalized;
    });
    setItems(rows);
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      for (const id of columnsNeededFromItems(rows)) next.add(id);
      return next;
    });
    if (data.finished || data.payRun?.status === "COMPLETED") {
      setFinished(true);
    }
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    fetch("/api/payroll/wizard")
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setMessage(data.error);
          return;
        }
        applyPayload(data);
      })
      .finally(() => setLoading(false));
  }, [applyPayload]);

  useEffect(() => {
    load();
  }, [load]);

  const locked = Boolean(payload?.wizard.locked || finished);
  // Without an explicit ?step=, always open at Who’s paid so users confirm
  // pay group + employees before Enter amounts (do not resume mid-wizard).
  const step = !payload
    ? 1
    : stepParam >= 1 && stepParam <= 5
      ? Math.min(
          stepParam,
          locked ? 5 : Math.max(payload.wizard.maxReachedStep, 1),
        )
      : 1;

  useEffect(() => {
    if (!payload || !stepParam || stepParam < 1 || stepParam > 5) return;
    if (stepParam === (payload.wizard.step ?? 1) && stepParam === step) return;
    if (stepParam > payload.wizard.maxReachedStep && !payload.wizard.locked) return;

    // Returning to enter-pay from review should unlock editing.
    if (
      stepParam <= 3 &&
      (payload.payRun.status === "REVIEW" || payload.wizard.locked) &&
      payload.payRun.status !== "COMPLETED"
    ) {
      void (async () => {
        const res = await apiFetch("/api/payroll/wizard", {
          method: "POST",
          body: JSON.stringify({
            action: "back",
            step: Math.max(stepParam + 1, 4),
            payGroupId,
            selectedEmployeeIds: Array.from(selected),
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data) {
          applyPayload(data);
          setPayload((prev) =>
            prev || data
              ? {
                  ...(data as WizardPayload),
                  wizard: { ...(data as WizardPayload).wizard, step: stepParam },
                }
              : prev,
          );
        }
      })();
      return;
    }

    setPayload((prev) =>
      prev ? { ...prev, wizard: { ...prev.wizard, step: stepParam } } : prev,
    );
  }, [stepParam, payload, step, payGroupId, selected, applyPayload]);

  const activeColumns = useMemo(
    () => ADDABLE_COLUMNS.filter((c) => visibleColumns.has(c.id)),
    [visibleColumns],
  );

  const includedItems = useMemo(
    () => items.filter((row) => !excluded.has(row.employeeId)),
    [items, excluded],
  );

  const liveTotals = useMemo(() => {
    const base = includedItems.reduce(
      (acc, row) => {
        const gross = row.grossPreview ?? recomputeGross(row);
        const statutory = mockStatutoryPreview(gross);
        acc.gross += statutory.grossPay;
        acc.cpp += statutory.cpp;
        acc.ei += statutory.ei;
        acc.tax += statutory.tax;
        acc.net += employeeNet(row);
        acc.employerCost += statutory.employerCost;
        acc.deductions += deductionTotal(row);
        return acc;
      },
      { gross: 0, cpp: 0, ei: 0, tax: 0, net: 0, employerCost: 0, deductions: 0 },
    );
    return { ...base, employeeCount: includedItems.length, estimateOnly: true };
  }, [includedItems]);

  async function persistExclusions(next: Set<string>) {
    setExcluded(next);
    await apiFetch("/api/payroll/wizard", {
      method: "PATCH",
      body: JSON.stringify({
        saveOnly: true,
        step,
        payGroupId,
        selectedEmployeeIds: Array.from(selected),
        excludedEmployeeIds: Array.from(next),
      }),
    });
  }

  function toggleDetailExpanded(employeeId: string) {
    setExpandedDetailIds((prev) => {
      const next = new Set(prev);
      if (next.has(employeeId)) next.delete(employeeId);
      else next.add(employeeId);
      return next;
    });
  }

  function renderPayDetailBody(row: PayItem) {
    const primary = primaryFieldMeta(row);
    const vac = vacationBreakdown(row);
    const statutory = mockStatutoryPreview(row.grossPreview ?? recomputeGross(row));
    const ytd = payload?.ytdByEmployeeId?.[row.employeeId];
    return (
      <div className="payroll-review-detail stack">
        <dl className="review-dl">
          <dt>{t("colEmployee")}</dt>
          <dd>
            {row.name} · {payTypeLabel(row.payType)}
          </dd>
          <dt>{t("colRate")}</dt>
          <dd>{formatRateCell(row, locale)}</dd>
          {primary.hasQuantity ? (
            <>
              <dt>{t(primary.labelKey)}</dt>
              <dd>
                {row.payType === "COMMISSION" ? money(primary.value, locale) : primary.value}
              </dd>
            </>
          ) : (
            <>
              <dt>{t("salaryAmount")}</dt>
              <dd>{money(primary.value, locale)}</dd>
              <dt>{t("standardHours")}</dt>
              <dd>{row.defaultRegularHours ?? 40}</dd>
            </>
          )}
          {row.payType === "PER_MILE" || row.payType === "COMMISSION" ? (
            <>
              <dt>{t("hoursWorked")}</dt>
              <dd>{row.regularHours || 0}</dd>
            </>
          ) : null}
          {ADDABLE_COLUMNS.filter(
            (c) => getColumnValue(row, c) > 0 && !isPrimaryQuantityColumn(row, c),
          ).flatMap((col) => [
            <dt key={`${col.id}-dt`}>{t(col.labelKey)}</dt>,
            <dd key={`${col.id}-dd`}>
              {col.isHours
                ? getColumnValue(row, col)
                : money(getColumnValue(row, col), locale)}
            </dd>,
          ])}
          {vac.method === "EACH_PAY" && vac.payout > 0
            ? [
                <dt key="vac-pay-dt">{t("vacationPaidThisPeriod")}</dt>,
                <dd key="vac-pay-dd">{money(vac.payout, locale)}</dd>,
              ]
            : null}
          {vac.method === "RETAINED"
            ? [
                <dt key="vac-acc-dt">{t("vacationAccruedThisPeriod")}</dt>,
                <dd key="vac-acc-dd">{money(vac.accrued, locale)}</dd>,
                <dt key="vac-bal-dt">{t("vacationRunningBalance")}</dt>,
                <dd key="vac-bal-dd">{vac.runningBalance}</dd>,
              ]
            : null}
          <dt>{t("grossPay")}</dt>
          <dd>{money(row.grossPreview ?? recomputeGross(row), locale)}</dd>
          <dt>{t("cpp")}</dt>
          <dd>{money(statutory.cpp, locale)}</dd>
          <dt>{t("ei")}</dt>
          <dd>{money(statutory.ei, locale)}</dd>
          <dt>{t("tax")}</dt>
          <dd>{money(statutory.tax, locale)}</dd>
          <dt>{t("deductions")}</dt>
          <dd>{money(deductionTotal(row), locale)}</dd>
          <dt>{t("netPay")}</dt>
          <dd>{money(employeeNet(row), locale)}</dd>
        </dl>
        {ytd ? (
          <div className="payroll-review-ytd">
            <h3>{t("ytdTitle", { year: ytd.calendarYear })}</h3>
            <dl className="review-dl">
              <dt>{t("ytdGross")}</dt>
              <dd>{money(ytd.grossPay, locale)}</dd>
              <dt>{t("ytdCpp")}</dt>
              <dd>{money(ytd.cpp, locale)}</dd>
              <dt>{t("ytdEi")}</dt>
              <dd>{money(ytd.ei, locale)}</dd>
              <dt>{t("ytdTax")}</dt>
              <dd>{money(ytd.tax, locale)}</dd>
              <dt>{t("ytdNet")}</dt>
              <dd>{money(ytd.netPay, locale)}</dd>
            </dl>
          </div>
        ) : null}
        <p className="field-hint">{t("estimateNote")}</p>
        {row.payType === "PER_MILE" || row.payType === "COMMISSION" ? (
          <p className="field-hint">{t("hoursWorkedComplianceNote")}</p>
        ) : null}
      </div>
    );
  }

  function freqLabel(value: string) {
    const found = PAYROLL_FREQUENCIES.find((f) => f.value === value);
    if (!found) return value;
    try {
      return tOptions(found.labelKey);
    } catch {
      return value;
    }
  }

  function payTypeLabel(code: string) {
    try {
      return tOptions(`payType.${code}`);
    } catch {
      return code;
    }
  }

  function warningText(w: { code: string; message?: string; employeeName?: string }) {
    const key = w.message?.startsWith("warn") ? w.message : null;
    if (key) {
      try {
        return tReview(key as "warnMissingSin", { name: w.employeeName ?? "" });
      } catch {
        /* fall through */
      }
    }
    return w.message || w.code;
  }

  function toggleColumn(id: string, on: boolean) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else {
        next.delete(id);
        const col = ADDABLE_COLUMNS.find((c) => c.id === id);
        if (col) {
          setItems((rows) =>
            rows.map((row) => {
              const cleared = setColumnValue(row, col, 0);
              return { ...cleared, grossPreview: recomputeGross(cleared) };
            }),
          );
        }
      }
      return next;
    });
  }

  function patchItem(employeeId: string, patch: Partial<PayItem>) {
    setItems((prev) =>
      prev.map((row) => {
        if (row.employeeId !== employeeId) return row;
        const next = { ...row, ...patch };
        next.grossPreview = recomputeGross(next);
        return next;
      }),
    );
    setPreviewReady(false);
  }

  function patchColumn(employeeId: string, col: ColumnDef, value: number) {
    setItems((prev) =>
      prev.map((row) => {
        if (row.employeeId !== employeeId) return row;
        const next = setColumnValue(row, col, value);
        next.grossPreview = recomputeGross(next);
        return next;
      }),
    );
    setPreviewReady(false);
  }

  async function onPayGroupChange(value: string) {
    setPayGroupId(value);
    setBusy(true);
    setMessage(null);
    const res = await apiFetch("/api/payroll/wizard", {
      method: "PATCH",
      body: JSON.stringify({
        saveOnly: true,
        step: 1,
        payGroupId: value,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || t("saveFailed"));
      return;
    }
    applyPayload(data);
    setSavedAt(new Date().toISOString());
  }

  async function saveProgress(next?: {
    step?: number;
    payGroupId?: string | null;
    selectedEmployeeIds?: string[];
  }) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await apiFetch("/api/payroll/wizard", {
        method: "PATCH",
        body: JSON.stringify({
          saveOnly: true,
          step: next?.step ?? step,
          ...(next?.payGroupId !== undefined || payGroupId
            ? { payGroupId: next?.payGroupId ?? payGroupId }
            : {}),
          selectedEmployeeIds: next?.selectedEmployeeIds ?? Array.from(selected),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || t("saveFailed"));
        return false;
      }
      applyPayload(data);
      setSavedAt(new Date().toISOString());
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function saveEntries() {
    if (items.length === 0) return true;
    const res = await apiFetch("/api/payroll/hours", {
      method: "POST",
      body: JSON.stringify({
        items: items.map((row) => {
          const vac = vacationBreakdown(row);
          return {
            employeeId: row.employeeId,
            regularHours: row.regularHours,
            overtimeHours: row.overtimeHours,
            vacationHours: row.vacationHours,
            statHolidayHours: row.statHolidayHours,
            sickHours: 0,
            miles: row.miles ?? 0,
            pieceUnits: row.pieceUnits ?? 0,
            pieceRate: row.pieceRate ?? null,
            bonusAmount: row.bonusAmount,
            commissionAmount: row.commissionAmount,
            // Persist EACH_PAY vacation into the item so gross includes it.
            vacationPayout: vac.payout,
            expenseReimbursement: 0,
            otherIncome: row.otherIncome,
            deductionAmount: deductionTotal(row),
            benefitAmount: row.benefitAmount,
            salaryPeriodAmount: row.salaryPeriodAmount,
            hourlyRate: row.hourlyRate,
            lineItems: row.lineItems || [],
          };
        }),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage(data.error || t("saveFailed"));
      return false;
    }
    return true;
  }

  async function savePreview() {
    setBusy(true);
    setMessage(null);
    try {
      if (step === 3 || step === 4) {
        const ok = await saveEntries();
        if (!ok) return;
      }
      await saveProgress({ step: Math.max(step, 4) });
      setPreviewReady(true);
      setMessage(null);
      setSavedAt(new Date().toISOString());
      if (step < 4) {
        router.replace("/payroll?step=4");
        setPayload((prev) =>
          prev ? { ...prev, wizard: { ...prev.wizard, step: 4, maxReachedStep: Math.max(prev.wizard.maxReachedStep, 4) } } : prev,
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function goBack() {
    await goToStep(Math.max(1, step - 1));
  }

  async function goToStep(target: number) {
    if (!payload || busy || finished) return;
    if (target < 1 || target > 5 || target === step) return;
    const maxReached = payload.wizard.maxReachedStep;
    if (target > maxReached && target > step) return;
    if (payload.payRun.status === "COMPLETED") return;

    setBusy(true);
    setMessage(null);
    try {
      if (step === 3 && target !== 3) await saveEntries();

      // Backward jumps (and unlocking REVIEW) go through the back action.
      if (target < step) {
        const res = await apiFetch("/api/payroll/wizard", {
          method: "POST",
          body: JSON.stringify({
            action: "back",
            step,
            toStep: target,
            payGroupId,
            selectedEmployeeIds: Array.from(selected),
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) {
          setMessage((data && data.error) || t("saveFailed"));
          return;
        }
        applyPayload(data);
        setSavedAt(new Date().toISOString());
        router.replace(`/payroll?step=${data.wizard?.step ?? target}`);
        return;
      }

      const saved = await saveProgress({ step: target });
      if (!saved) return;
      router.replace(`/payroll?step=${target}`);
    } finally {
      setBusy(false);
    }
  }

  async function goNext() {
    setBusy(true);
    setMessage(null);
    try {
      if (step === 2 && selected.size === 0) {
        setMessage(t("selectEmployeesRequired"));
        return;
      }
      if (step === 3) {
        const ok = await saveEntries();
        if (!ok) return;
      }

      if (step === 1 && !payGroupId) {
        setMessage(t("selectPayGroupRequired"));
        return;
      }

      const res = await apiFetch("/api/payroll/wizard", {
        method: "POST",
        body: JSON.stringify({
          action: "advance",
          step,
          payGroupId,
          selectedEmployeeIds: Array.from(selected),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data.error || t("continueFailed"));
        if (data.wizard || data.payRun) applyPayload(data as WizardPayload);
        return;
      }
      applyPayload(data as WizardPayload);
      setSavedAt(new Date().toISOString());
      router.replace(`/payroll?step=${data.wizard.step}`);
    } catch {
      setMessage(t("continueFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await apiFetch("/api/payroll/wizard", {
        method: "POST",
        body: JSON.stringify({
          action: "approve",
          expectedVersion: payload?.payRun.version,
          excludedEmployeeIds: Array.from(excluded),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || t("approveFailed"));
        return;
      }
      applyPayload(data);
      setFinished(true);
    } finally {
      setBusy(false);
    }
  }

  async function requestChanges() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await apiFetch("/api/payroll/wizard", {
        method: "POST",
        body: JSON.stringify({
          action: "request_changes",
          note: changeNote.trim() || t("requestChangesDefault"),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || t("requestChangesFailed"));
        return;
      }
      applyPayload(data);
      router.replace("/payroll?step=3");
    } finally {
      setBusy(false);
    }
  }

  function toggleAll(checked: boolean) {
    if (!payload) return;
    setSelected(checked ? new Set(payload.employees.map((e) => e.id)) : new Set());
  }

  function toggleOne(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function savePeriodDates() {
    if (!payload || locked || busy) return;
    const startDate = periodDraft.startDate || toInputDate(payload.payRun.payPeriod.startDate);
    const endDate = periodDraft.endDate || toInputDate(payload.payRun.payPeriod.endDate);
    const payDate = periodDraft.payDate || toInputDate(payload.payRun.payPeriod.payDate);
    if (!startDate || !endDate || !payDate) return;
    if (endDate <= startDate) {
      setPeriodWarning(t("periodEndBeforeStart"));
      return;
    }
    const advanceWarn = payDate < endDate ? t("periodPayBeforeEndWarn") : null;
    setPeriodWarning(advanceWarn);
    setBusy(true);
    setMessage(null);
    const res = await apiFetch("/api/payroll/period", {
      method: "PATCH",
      body: JSON.stringify({
        startDate: toApiDate(startDate),
        endDate: toApiDate(endDate),
        payDate: toApiDate(payDate),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || t("saveFailed"));
      return;
    }
    if (data.payRun) {
      setPayload((prev) =>
        prev
          ? {
              ...prev,
              payRun: {
                ...prev.payRun,
                ...data.payRun,
                payPeriod: data.payRun.payPeriod,
              },
            }
          : prev,
      );
      setPeriodDraft({
        startDate: data.payRun.payPeriod.startDate.slice(0, 10),
        endDate: data.payRun.payPeriod.endDate.slice(0, 10),
        payDate: data.payRun.payPeriod.payDate.slice(0, 10),
      });
    }
    if (Array.isArray(data.warnings) && data.warnings.length && !advanceWarn) {
      setPeriodWarning(t("periodPayBeforeEndWarn"));
    }
    setSavedAt(new Date().toISOString());
  }

  if (loading || !payload) {
    return <p className="muted">{t("loading")}</p>;
  }

  const period = payload.payRun.payPeriod;
  const warnings = (payload.warnings || []).filter((w) =>
    ["MISSING_SIN", "MISSING_BANKING", "MISSING_TD1", "HIGH_OVERTIME", "NEGATIVE_EARNINGS"].some(
      (code) => w.code.includes(code),
    ),
  );
  const attentionByEmployee = new Map<
    string,
    { employeeId: string; employeeName: string; issues: string[] }
  >();
  for (const w of warnings) {
    const key = w.employeeId || `other-${w.code}`;
    const existing = attentionByEmployee.get(key);
    const issue = warningText(w);
    if (existing) {
      if (!existing.issues.includes(issue)) existing.issues.push(issue);
    } else {
      attentionByEmployee.set(key, {
        employeeId: w.employeeId || "",
        employeeName: w.employeeName || t("colEmployee"),
        issues: [issue],
      });
    }
  }
  const attentionRows = Array.from(attentionByEmployee.values());

  return (
    <section className="stack payroll-wizard">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <Link href="/payroll/complete" className="button-link">
            {t("viewHistory")}
          </Link>
        }
      />

      <div className="payroll-wizard-progress" aria-live="polite">
        <p className="payroll-wizard-progress-label">
          {t("stepOf", { current: step, total: 5 })}
        </p>
        <ol className="payroll-wizard-stepper payroll-wizard-stepper-line" aria-label={t("stepsLabel")}>
          {PAYROLL_WIZARD_STEPS.map((key, idx) => {
            const n = idx + 1;
            const done = n < step || finished;
            const active = n === step && !finished;
            const reachable =
              !finished &&
              payload.payRun.status !== "COMPLETED" &&
              (n <= payload.wizard.maxReachedStep || n <= step);
            return (
              <li key={key} data-active={active} data-done={done} data-clickable={reachable}>
                <button
                  type="button"
                  className="payroll-wizard-step-btn"
                  disabled={!reachable || busy || active}
                  onClick={() => void goToStep(n)}
                  aria-current={active ? "step" : undefined}
                >
                  <span className="payroll-wizard-marker" aria-hidden>
                    {done ? "✓" : n}
                  </span>
                  <span className="payroll-wizard-step-label">{t(`steps.${key}`)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {message ? (
        <p className="banner-warn" role="alert">
          {message}
        </p>
      ) : null}
      {previewReady && !message ? (
        <p className="banner-ok" role="status">
          {t("previewSaved")}
        </p>
      ) : null}
      {savedAt && !message && !previewReady ? (
        <p className="muted payroll-wizard-saved" role="status">
          {t("autoSaved")}
        </p>
      ) : null}

      <div className="card stack payroll-wizard-panel">
        {finished || (locked && step === 5 && payload.payRun.status === "COMPLETED") ? (
          <div className="stack">
            <h2>{t("finishTitle")}</h2>
            <p className="muted">{t("finishBody")}</p>
            <ul className="checklist">
              <li>{t("finishApprove")}</li>
              <li>{t("finishStubs")}</li>
              <li>{t("finishJournal")}</li>
            </ul>
            {payload.payRun.payrollNumber ? (
              <p>
                {t("payrollNumber")}: <strong>{payload.payRun.payrollNumber}</strong>
              </p>
            ) : null}
            <div className="wizard-actions">
              <Link href="/dashboard" className="button-primary">
                {t("backToDashboard")}
              </Link>
              <Link href="/payroll/complete" className="button-secondary">
                {t("viewHistory")}
              </Link>
            </div>
          </div>
        ) : null}

        {!finished && step === 1 ? (
          <div className="stack">
            <h2>{t("payGroupTitle")}</h2>
            <p className="muted">{t("payGroupHelp")}</p>
            {(payload.payGroups?.length ?? 0) === 0 ? (
              <div className="stack">
                <p>{t("noPayGroups")}</p>
                <p className="muted">{t("noPayGroupsHelp")}</p>
                <Link href="/company-settings?tab=payGroups" className="button-primary">
                  {t("goToPayGroups")}
                </Link>
              </div>
            ) : (
              <>
                <div className="payroll-choice-grid" role="radiogroup" aria-label={t("payGroupTitle")}>
                  {(payload.payGroups || []).map((group) => {
                    const selectedGroup = payGroupId === group.id;
                    return (
                      <label
                        key={group.id}
                        className="payroll-choice-tile"
                        data-selected={selectedGroup}
                      >
                        <input
                          type="radio"
                          name="payGroupId"
                          value={group.id}
                          checked={selectedGroup}
                          disabled={locked || busy}
                          onChange={() => void onPayGroupChange(group.id)}
                        />
                        <span className="payroll-choice-radio" aria-hidden />
                        <span className="payroll-choice-copy">
                          <strong>{group.name}</strong>
                          <span className="muted">
                            {freqLabel(group.frequency)}
                            {" · "}
                            {t("payGroupEmployeeCount", { count: group.employeeCount })}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                {payGroupId ? (
                  <div className="stack">
                    <p className="muted">{t("periodEditHelp")}</p>
                    <div className="form-grid form-grid-compact">
                      <label>
                        {t("periodStart")}
                        <input
                          type="date"
                          value={periodDraft.startDate || toInputDate(period.startDate)}
                          disabled={locked || busy}
                          onChange={(e) =>
                            setPeriodDraft((prev) => ({ ...prev, startDate: e.target.value }))
                          }
                          onBlur={() => void savePeriodDates()}
                        />
                      </label>
                      <label>
                        {t("periodEnd")}
                        <input
                          type="date"
                          value={periodDraft.endDate || toInputDate(period.endDate)}
                          disabled={locked || busy}
                          onChange={(e) =>
                            setPeriodDraft((prev) => ({ ...prev, endDate: e.target.value }))
                          }
                          onBlur={() => void savePeriodDates()}
                        />
                      </label>
                      <label>
                        {t("paymentDate")}
                        <input
                          type="date"
                          value={periodDraft.payDate || toInputDate(period.payDate)}
                          disabled={locked || busy}
                          onChange={(e) =>
                            setPeriodDraft((prev) => ({ ...prev, payDate: e.target.value }))
                          }
                          onBlur={() => void savePeriodDates()}
                        />
                      </label>
                    </div>
                    {periodWarning ? (
                      <p className="banner-warn" role="status">
                        {periodWarning}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : null}

        {!finished && step === 2 ? (
          <div className="stack">
            <h2>{t("employeesTitle")}</h2>
            <p className="muted">{t("employeesHelp")}</p>
            {payload.eligibility && payload.eligibility.activeCount > 0 ? (
              <div className="banner-warn stack" role="status">
                <p>
                  {t("eligibilitySummary", {
                    included: payload.eligibility.includedCount,
                    active: payload.eligibility.activeCount,
                    excluded: payload.eligibility.excluded.length,
                  })}
                </p>
                {payload.eligibility.excluded.length > 0 ? (
                  <ul className="payroll-exclusion-list">
                    {payload.eligibility.excluded.map((row) => (
                      <li key={row.id}>
                        <strong>{row.name}</strong>
                        {" — "}
                        {row.reason === "other_pay_group"
                          ? t("exclusionReason.other_pay_group", {
                              group: row.payGroupName || "—",
                            })
                          : t(`exclusionReason.${row.reason}`)}
                        {row.missingChecklist && row.missingChecklist.length > 0 ? (
                          <div className="missing-checklist">
                            <span className="muted">{t("missingPrefix")} </span>
                            {row.missingChecklist.map((item, idx) => (
                              <span key={item.code}>
                                {idx > 0 ? ", " : null}
                                <Link href={item.fixHref} className="button-link">
                                  {tEmployeesMissing(item.labelKey)}
                                </Link>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <>
                            {" · "}
                            <Link href={`/employees/${row.id}`} className="button-link">
                              {t("fixExcluded")}
                            </Link>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            <div className="inline-actions">
              <Checkbox
                label={t("selectAll")}
                checked={
                  payload.employees.length > 0 && selected.size === payload.employees.length
                }
                disabled={locked || payload.employees.length === 0}
                onChange={(e) => toggleAll(e.target.checked)}
              />
              <span className="muted">
                {t("selectedCount", { count: selected.size, total: payload.employees.length })}
              </span>
            </div>
            {payload.employees.length === 0 ? (
              <div className="stack">
                <p className="muted">{t("noEmployeesInPayGroup")}</p>
                <div className="inline-actions">
                  <Link href="/employees" className="button-secondary">
                    {t("assignEmployees")}
                  </Link>
                  <Link href="/employees/new" className="button-secondary">
                    {t("addEmployee")}
                  </Link>
                </div>
              </div>
            ) : (
              <ul className="payroll-employee-list">
                {payload.employees.map((emp) => (
                  <li key={emp.id}>
                    <label className="payroll-employee-row">
                      <Checkbox
                        checked={selected.has(emp.id)}
                        disabled={locked}
                        onChange={(e) => toggleOne(emp.id, e.target.checked)}
                        aria-label={emp.name}
                      />
                      <span className="payroll-employee-name">{emp.name}</span>
                      <span className="muted">{payTypeLabel(emp.payType)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {!finished && step === 3 ? (
          <div className="stack">
            <div className="payroll-enter-header">
              <div>
                <h2>{t("enterTitle")}</h2>
                <p className="muted">
                  {t("enterHelpDated", {
                    start: formatDate(period.startDate, locale),
                    end: formatDate(period.endDate, locale),
                    pay: formatDate(period.payDate, locale),
                  })}
                </p>
                <div className="payroll-context-links">
                  <button
                    type="button"
                    className="button-link"
                    disabled={busy || locked}
                    onClick={() => void goToStep(1)}
                  >
                    {t("changePayGroup")}
                  </button>
                  <button
                    type="button"
                    className="button-link"
                    disabled={busy || locked}
                    onClick={() => void goToStep(2)}
                  >
                    {t("changeEmployees")}
                  </button>
                </div>
              </div>
              <button
                type="button"
                className="button-secondary payroll-add-trigger"
                disabled={locked}
                aria-expanded={menuOpen}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setMenuOpen((v) => !v);
                }}
              >
                {menuOpen ? t("doneExtras") : t("addIncomeDeductions")}
              </button>
            </div>

            {menuOpen ? (
              <div
                className="payroll-add-panel payroll-add-panel-inline"
                role="region"
                aria-label={t("addIncomeDeductions")}
              >
                <div className="payroll-add-section">
                  <p className="payroll-add-heading">{t("incomeTypes")}</p>
                  <div className="payroll-add-grid">
                    {ADDABLE_COLUMNS.filter((c) => c.group === "income").map((col) => {
                      const on = visibleColumns.has(col.id);
                      return (
                        <label key={col.id} className="payroll-add-tile" data-selected={on}>
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={(e) => toggleColumn(col.id, e.target.checked)}
                          />
                          <span className="payroll-add-check" aria-hidden />
                          <span className="payroll-add-copy">
                            <strong>{t(col.labelKey)}</strong>
                            <span className="muted">{t(col.hintKey as "hintOvertime")}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div className="payroll-add-section">
                  <p className="payroll-add-heading">{t("deductionTypes")}</p>
                  <div className="payroll-add-grid">
                    {ADDABLE_COLUMNS.filter((c) => c.group === "deduction").map((col) => {
                      const on = visibleColumns.has(col.id);
                      return (
                        <label key={col.id} className="payroll-add-tile" data-selected={on}>
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={(e) => toggleColumn(col.id, e.target.checked)}
                          />
                          <span className="payroll-add-check" aria-hidden />
                          <span className="payroll-add-copy">
                            <strong>{t(col.labelKey)}</strong>
                            <span className="muted">{t(col.hintKey as "hintRrsp")}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <p className="field-hint">{t("addColumnsHint")}</p>
              </div>
            ) : null}

            {items.length === 0 ? (
              <p className="muted">{t("enterEmpty")}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table payroll-enter-grid payroll-enter-table">
                  <thead>
                    <tr>
                      <th>{t("colEmployee")}</th>
                      <th>{t("colRate")}</th>
                      <th>{t("colQuantity")}</th>
                      {activeColumns.map((col) => (
                        <th key={col.id}>{t(col.labelKey)}</th>
                      ))}
                      <th>{t("colGross")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => {
                      const primary = primaryFieldMeta(row);
                      return (
                        <tr key={row.employeeId}>
                          <td>
                            <div className="stack-xs">
                              <strong>{row.name}</strong>
                              <span className="muted">{payTypeLabel(row.payType)}</span>
                            </div>
                          </td>
                          <td className="tabular">{formatRateCell(row, locale)}</td>
                          <td>
                            <div className="payroll-qty-inline">
                              {primary.hasQuantity ? (
                                <label className="payroll-qty-line">
                                  <span>{t(primary.labelKey)}</span>
                                  <input
                                    type="number"
                                    min={0}
                                    step={primary.step}
                                    disabled={locked}
                                    aria-label={`${row.name} ${t(primary.labelKey)}`}
                                    value={primary.value}
                                    onChange={(e) => {
                                      const value = Number(e.target.value) || 0;
                                      patchItem(row.employeeId, { [primary.field]: value });
                                    }}
                                  />
                                </label>
                              ) : (
                                <span className="payroll-qty-line muted" title={t("standardHours")}>
                                  <span>
                                    {t("standardHours")}: {row.defaultRegularHours ?? 40}
                                  </span>
                                </span>
                              )}
                              {row.payType === "PER_MILE" ||
                              row.payType === "COMMISSION" ||
                              row.payType === "PIECEWORK" ? (
                                <label className="payroll-qty-line">
                                  <span>{t("hoursWorked")}</span>
                                  <input
                                    type="number"
                                    min={0}
                                    step={0.25}
                                    disabled={locked}
                                    aria-label={`${row.name} ${t("hoursWorked")}`}
                                    value={row.regularHours || 0}
                                    onChange={(e) => {
                                      const value = Number(e.target.value) || 0;
                                      patchItem(row.employeeId, { regularHours: value });
                                    }}
                                  />
                                </label>
                              ) : null}
                            </div>
                          </td>
                          {activeColumns.map((col) => (
                            <td key={col.id}>
                              {isPrimaryQuantityColumn(row, col) ? (
                                <span className="muted">—</span>
                              ) : (
                                <input
                                  type="number"
                                  min={0}
                                  step={col.isHours ? 0.25 : 0.01}
                                  disabled={locked}
                                  aria-label={`${row.name} ${t(col.labelKey)}`}
                                  value={getColumnValue(row, col)}
                                  onChange={(e) =>
                                    patchColumn(row.employeeId, col, Number(e.target.value) || 0)
                                  }
                                />
                              )}
                            </td>
                          ))}
                          <td className="tabular">{money(row.grossPreview ?? 0, locale)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="field-hint">{t("enterSimpleHint")}</p>
          </div>
        ) : null}

        {!finished && step === 4 ? (
          <div className="stack">
            <h2>{t("reviewTitle")}</h2>
            <p className="muted">{t("reviewHelp")}</p>
            {payload.wizard.changeRequestNote ? (
              <p className="banner-warn" role="status">
                {t("changeRequestBanner", { note: payload.wizard.changeRequestNote })}
              </p>
            ) : null}

            <div className="payroll-summary-inline" aria-label={t("reviewTitle")}>
              <span>
                <span className="muted">{t("payPeriod")}</span>
                <strong>
                  {formatDate(period.startDate, locale)} – {formatDate(period.endDate, locale)}
                </strong>
              </span>
              <span className="payroll-summary-sep" aria-hidden>
                ·
              </span>
              <span>
                <span className="muted">{t("paymentDate")}</span>
                <strong>{formatDate(period.payDate, locale)}</strong>
              </span>
              <span className="payroll-summary-sep" aria-hidden>
                ·
              </span>
              <span>
                <span className="muted">{t("employeesPaid")}</span>
                <strong>{liveTotals.employeeCount}</strong>
              </span>
            </div>

            <dl className="payroll-totals payroll-totals-compact">
              <div>
                <dt>{t("grossPay")}</dt>
                <dd>{money(liveTotals.gross, locale)}</dd>
              </div>
              <div>
                <dt>{t("tax")}</dt>
                <dd>{money(liveTotals.tax + liveTotals.cpp + liveTotals.ei, locale)}</dd>
              </div>
              <div>
                <dt>{t("deductions")}</dt>
                <dd>{money(liveTotals.deductions, locale)}</dd>
              </div>
              <div>
                <dt>{t("netPay")}</dt>
                <dd>{money(liveTotals.net, locale)}</dd>
              </div>
            </dl>
            <p className="field-hint">{t("estimateNote")}</p>

            {attentionRows.length > 0 ? (
              <p className="banner-warn payroll-attention-banner" role="status">
                <span aria-hidden="true">⚠️ </span>
                {t("attentionBanner", { count: attentionRows.length })}
                {" — "}
                <button
                  type="button"
                  className="button-link"
                  onClick={() => {
                    const first = attentionRows.find((r) => r.employeeId)?.employeeId;
                    if (first) setFlagExpandedId(first);
                  }}
                >
                  {t("attentionReview")}
                </button>
              </p>
            ) : null}

            <div className="table-wrap">
              <table className="data-table data-table-compact">
                <thead>
                  <tr>
                    <th aria-label={t("colDetails")} />
                    <th>{t("colEmployee")}</th>
                    <th>{t("grossPay")}</th>
                    <th>{t("netPay")}</th>
                    <th>{t("colFlag")}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => {
                    const statutory = mockStatutoryPreview(row.grossPreview ?? 0);
                    const attention = attentionByEmployee.get(row.employeeId);
                    const isExcluded = excluded.has(row.employeeId);
                    const flagOpen = flagExpandedId === row.employeeId;
                    const detailOpen = expandedDetailIds.has(row.employeeId);
                    return (
                      <Fragment key={row.employeeId}>
                        <tr
                          className="payroll-review-row"
                          data-excluded={isExcluded}
                          data-expanded={detailOpen}
                          onClick={(e) => {
                            const target = e.target as HTMLElement;
                            if (target.closest("button, a, input, label")) return;
                            toggleDetailExpanded(row.employeeId);
                          }}
                        >
                          <td>
                            <button
                              type="button"
                              className="payroll-review-expand-btn"
                              aria-expanded={detailOpen}
                              aria-label={
                                detailOpen
                                  ? t("collapseDetails", { name: row.name })
                                  : t("expandDetails", { name: row.name })
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleDetailExpanded(row.employeeId);
                              }}
                            >
                              <span aria-hidden="true">{detailOpen ? "▾" : "▸"}</span>
                            </button>
                          </td>
                          <td>
                            {row.name}
                            {isExcluded ? (
                              <span className="badge neutral">{t("excluded")}</span>
                            ) : null}
                          </td>
                          <td className="tabular">{money(statutory.grossPay, locale)}</td>
                          <td className="tabular">{money(employeeNet(row), locale)}</td>
                          <td>
                            {attention ? (
                              <div className="payroll-flag-cell">
                                <Popover
                                  open={flagOpen}
                                  onOpenChange={(next) =>
                                    setFlagExpandedId(next ? row.employeeId : null)
                                  }
                                  align="end"
                                  role="dialog"
                                  className="payroll-flag-detail"
                                  estimatedWidth={260}
                                  estimatedHeight={160}
                                  trigger={({ ref, open: isOpen, toggle }) => (
                                    <button
                                      ref={ref as RefObject<HTMLButtonElement>}
                                      type="button"
                                      className="payroll-flag-btn"
                                      title={attention.issues.join("; ")}
                                      aria-label={t("attentionFlagLabel", {
                                        name: row.name,
                                        issues: attention.issues.join("; "),
                                      })}
                                      aria-expanded={isOpen}
                                      onClick={toggle}
                                    >
                                      <span aria-hidden="true">⚠️</span>
                                    </button>
                                  )}
                                >
                                  <ul className="payroll-flag-issues">
                                    {attention.issues.map((issue) => (
                                      <li key={issue}>{issue}</li>
                                    ))}
                                  </ul>
                                  <div className="inline-actions">
                                    <Link
                                      href={`/employees/${row.employeeId}`}
                                      className="button-link"
                                      onClick={() => setFlagExpandedId(null)}
                                    >
                                      {t("attentionFixLink")}
                                    </Link>
                                    <button
                                      type="button"
                                      className="button-link"
                                      disabled={locked || busy}
                                      onClick={() => {
                                        const next = new Set(excluded);
                                        if (next.has(row.employeeId)) next.delete(row.employeeId);
                                        else next.add(row.employeeId);
                                        setFlagExpandedId(null);
                                        void persistExclusions(next);
                                      }}
                                    >
                                      {isExcluded ? t("includeEmployee") : t("excludeEmployee")}
                                    </button>
                                  </div>
                                </Popover>
                              </div>
                            ) : (
                              <span className="muted">—</span>
                            )}
                          </td>
                        </tr>
                        {detailOpen ? (
                          <tr className="payroll-review-detail-row">
                            <td colSpan={5}>{renderPayDetailBody(row)}</td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {!finished && step === 5 ? (
          <div className="stack">
            <h2>{t("approveTitle")}</h2>
            <p className="muted">{t("approveHelp")}</p>
            <div className="payroll-summary-inline" aria-label={t("approveTitle")}>
              <span>
                <span className="muted">{t("paymentDate")}</span>
                <strong>{formatDate(period.payDate, locale)}</strong>
              </span>
              <span className="payroll-summary-sep" aria-hidden>
                ·
              </span>
              <span>
                <span className="muted">{t("employeesPaid")}</span>
                <strong>{liveTotals.employeeCount}</strong>
              </span>
              <span className="payroll-summary-sep" aria-hidden>
                ·
              </span>
              <span>
                <span className="muted">{t("netPay")}</span>
                <strong>{money(liveTotals.net, locale)}</strong>
              </span>
            </div>
            {payload.remittance ? (
              <div className="settings-callout" role="status">
                <strong>{t("remittanceBeforeConfirm")}</strong>
                <p style={{ margin: "0.35rem 0 0" }}>
                  {t("remittanceAmountDue", {
                    amount: money(payload.remittance.amount, locale),
                    date: formatDate(payload.remittance.dueDate, locale),
                  })}
                </p>
                <p className="muted field-hint" style={{ margin: "0.25rem 0 0" }}>
                  {tOptions(payload.remittance.ruleKey as "remitterRegularHint")}
                </p>
              </div>
            ) : null}
            <ul className="checklist checklist-pending">
              <li>{t("willApprove")}</li>
              <li>{t("willStubs")}</li>
              <li>{t("willJournal")}</li>
            </ul>
            <p className="field-hint">{t("approveLockNote")}</p>
            {payload.payRun.status === "REVIEW" ? (
              <div className="stack">
                <label>
                  {t("requestChangesNote")}
                  <textarea
                    rows={3}
                    value={changeNote}
                    onChange={(e) => setChangeNote(e.target.value)}
                    placeholder={t("requestChangesPlaceholder")}
                  />
                </label>
                <button
                  type="button"
                  className="button-secondary"
                  disabled={busy || locked}
                  onClick={() => void requestChanges()}
                >
                  {t("requestChanges")}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {!finished ? (
        <div className="payroll-wizard-actions">
          <button
            type="button"
            className="button-secondary"
            disabled={busy || step <= 1 || locked}
            onClick={() => void goBack()}
          >
            {t("back")}
          </button>
          <div className="inline-actions">
            <button
              type="button"
              className="button-link"
              disabled={busy || locked}
              onClick={() =>
                void (async () => {
                  if (step === 3) await saveEntries();
                  await saveProgress();
                })()
              }
            >
              {t("saveContinueLater")}
            </button>
            {step === 3 || step === 4 ? (
              <button
                type="button"
                className="button-secondary"
                disabled={busy || locked || items.length === 0}
                onClick={() => void savePreview()}
              >
                {t("savePreview")}
              </button>
            ) : null}
            {step < 5 ? (
              <button
                type="button"
                className="button-primary"
                disabled={
                  busy ||
                  locked ||
                  (step === 1 && (!payGroupId || (payload?.payGroups?.length ?? 0) === 0)) ||
                  (step === 2 && selected.size === 0)
                }
                onClick={() => void goNext()}
              >
                {step === 4 ? t("continueApprove") : t("next")}
              </button>
            ) : (
              <button
                type="button"
                className="button-primary"
                disabled={busy || locked}
                onClick={() => void approve()}
              >
                {t("approveProcess")}
              </button>
            )}
          </div>
        </div>
      ) : null}

    </section>
  );
}
