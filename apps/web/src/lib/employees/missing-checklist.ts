/**
 * Explicit "why still Draft / excluded" checklist for employers.
 * Each item has a fixHref so the UI can deep-link without guessing.
 */

export type MissingChecklistItem = {
  code:
    | "pay_group"
    | "sin"
    | "hire_date"
    | "position"
    | "compensation"
    | "banking"
    | "vacation"
    | "td1"
    | "draft";
  /** i18n key under employees.missingChecklist.* */
  labelKey: string;
  fixHref: string;
};

type ChecklistEmployee = {
  id: string;
  isDraft?: boolean | null;
  status?: string | null;
  payGroupId?: string | null;
  hireDate?: string | Date | null;
  positionTitle?: string | null;
  payType?: string | null;
  hourlyRate?: number | null;
  salaryAmount?: number | null;
  commissionRate?: number | null;
  perMileRate?: number | null;
  pieceRate?: number | null;
  sinLast3?: string | null;
  sinCiphertext?: string | null;
  sinNeedsVerification?: boolean | null;
  vacationPercent?: number | null;
  vacationPayMethod?: string | null;
  banking?: {
    accountCiphertext?: string | null;
    accountNumberMasked?: string | null;
  } | null;
  taxProfile?: {
    sinMasked?: string | null;
    federalTD1ClaimCents?: number | null;
    provincialTD1ClaimCents?: number | null;
  } | null;
};

function hasCompensation(emp: ChecklistEmployee) {
  switch (emp.payType) {
    case "SALARY":
      return emp.salaryAmount != null && Number(emp.salaryAmount) > 0;
    case "COMMISSION":
      return emp.commissionRate != null && Number(emp.commissionRate) > 0;
    case "PER_MILE":
      return emp.perMileRate != null && Number(emp.perMileRate) > 0;
    case "PIECEWORK":
      return emp.pieceRate != null && Number(emp.pieceRate) > 0;
    case "HOURLY":
    default:
      return emp.hourlyRate != null && Number(emp.hourlyRate) > 0;
  }
}

export function buildEmployeeMissingChecklist(
  emp: ChecklistEmployee,
): MissingChecklistItem[] {
  const items: MissingChecklistItem[] = [];
  const base = `/employees/${emp.id}`;

  if (emp.isDraft || emp.status === "DRAFT") {
    items.push({
      code: "draft",
      labelKey: "draftIncomplete",
      fixHref: `/employees/new?id=${emp.id}`,
    });
  }
  if (!emp.payGroupId) {
    items.push({ code: "pay_group", labelKey: "payGroup", fixHref: `${base}?tab=employment` });
  }
  if (!emp.hireDate) {
    items.push({ code: "hire_date", labelKey: "hireDate", fixHref: `${base}?tab=employment` });
  }
  if (!emp.positionTitle?.trim()) {
    items.push({ code: "position", labelKey: "position", fixHref: `${base}?tab=employment` });
  }
  if (!hasCompensation(emp)) {
    items.push({
      code: "compensation",
      labelKey: "compensation",
      fixHref: `${base}?tab=compensation`,
    });
  }
  const hasSin =
    Boolean(emp.sinLast3) ||
    Boolean(emp.sinCiphertext) ||
    Boolean(emp.taxProfile?.sinMasked);
  if (!hasSin || emp.sinNeedsVerification) {
    items.push({ code: "sin", labelKey: "sin", fixHref: `${base}?tab=tax` });
  }
  if (
    !emp.banking?.accountCiphertext &&
    !emp.banking?.accountNumberMasked
  ) {
    items.push({ code: "banking", labelKey: "banking", fixHref: `${base}?tab=banking` });
  }
  if (emp.vacationPercent == null && !emp.vacationPayMethod) {
    items.push({ code: "vacation", labelKey: "vacation", fixHref: `${base}?tab=vacation` });
  }
  if (
    emp.taxProfile?.federalTD1ClaimCents == null &&
    emp.taxProfile?.provincialTD1ClaimCents == null
  ) {
    items.push({ code: "td1", labelKey: "td1", fixHref: `${base}?tab=tax` });
  }

  return items;
}
