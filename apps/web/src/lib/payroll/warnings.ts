import { EmployeeStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ReviewWarning = {
  code: string;
  messageKey: string;
  employeeId?: string;
  employeeName?: string;
  meta?: Record<string, string | number>;
};

function hasItemEarnings(item: {
  regularHours: unknown;
  overtimeHours: unknown;
  pieceUnits: unknown;
  miles: unknown;
  salaryPeriodAmount: unknown;
  bonusAmount: unknown;
  commissionAmount: unknown;
  vacationPayout: unknown;
  otherIncome: unknown;
}) {
  return (
    Number(item.regularHours) > 0 ||
    Number(item.overtimeHours) > 0 ||
    Number(item.pieceUnits) > 0 ||
    Number(item.miles) > 0 ||
    Number(item.salaryPeriodAmount) > 0 ||
    Number(item.bonusAmount) > 0 ||
    Number(item.commissionAmount) > 0 ||
    Number(item.vacationPayout) > 0 ||
    Number(item.otherIncome) > 0
  );
}

/** Foundation review warnings — informational until the calc engine exists. */
export async function collectReviewWarnings(payRunId: string, companyId: string) {
  const payRun = await prisma.payRun.findFirst({
    where: { id: payRunId, companyId },
    include: {
      items: {
        include: {
          employee: { include: { banking: true, taxProfile: true } },
        },
      },
    },
  });
  if (!payRun) return [] as ReviewWarning[];

  const warnings: ReviewWarning[] = [];
  const seenEmployees = new Set<string>();

  for (const item of payRun.items) {
    const emp = item.employee;
    const name = `${emp.firstName} ${emp.lastName}`;

    if (seenEmployees.has(emp.id)) {
      warnings.push({
        code: "DUPLICATE_EMPLOYEE",
        messageKey: "warnDuplicateEmployee",
        employeeId: emp.id,
        employeeName: name,
      });
    }
    seenEmployees.add(emp.id);

    if (!emp.sinCiphertext && !emp.taxProfile?.sinMasked) {
      warnings.push({
        code: "MISSING_SIN",
        messageKey: "warnMissingSin",
        employeeId: emp.id,
        employeeName: name,
      });
    }

    const banking = emp.banking;
    const paymentMethod = emp.paymentMethod ?? banking?.paymentMethod;
    if (
      (paymentMethod === "DIRECT_DEPOSIT" || paymentMethod === "direct_deposit") &&
      !banking?.accountCiphertext &&
      !banking?.accountNumberMasked
    ) {
      warnings.push({
        code: "MISSING_BANKING",
        messageKey: "warnMissingBanking",
        employeeId: emp.id,
        employeeName: name,
      });
    } else if (!banking?.accountCiphertext && !banking?.accountNumberMasked && !paymentMethod) {
      warnings.push({
        code: "MISSING_BANKING",
        messageKey: "warnMissingBanking",
        employeeId: emp.id,
        employeeName: name,
      });
    }

    if (emp.vacationPercent == null && !emp.vacationPayMethod) {
      warnings.push({
        code: "MISSING_VACATION",
        messageKey: "warnMissingVacation",
        employeeId: emp.id,
        employeeName: name,
      });
    }

    if (
      emp.taxProfile?.federalTD1ClaimCents == null &&
      emp.taxProfile?.provincialTD1ClaimCents == null
    ) {
      warnings.push({
        code: "MISSING_TD1",
        messageKey: "warnMissingTd1",
        employeeId: emp.id,
        employeeName: name,
      });
    }

    const regular = Number(item.regularHours);
    const overtime = Number(item.overtimeHours);
    if (regular > 0 && overtime > regular) {
      warnings.push({
        code: "HIGH_OVERTIME",
        messageKey: "warnHighOvertime",
        employeeId: emp.id,
        employeeName: name,
        meta: { overtime, regular },
      });
    }

    if (
      Number(item.regularHours) < 0 ||
      Number(item.overtimeHours) < 0 ||
      Number(item.miles) < 0 ||
      Number(item.pieceUnits) < 0 ||
      Number(item.bonusAmount) < 0 ||
      Number(item.commissionAmount) < 0
    ) {
      warnings.push({
        code: "NEGATIVE_EARNINGS",
        messageKey: "warnNegativeEarnings",
        employeeId: emp.id,
        employeeName: name,
      });
    }

    if (!hasItemEarnings(item) && emp.status === EmployeeStatus.ACTIVE) {
      warnings.push({
        code: "MISSING_INFO",
        messageKey: "warnMissingPayInfo",
        employeeId: emp.id,
        employeeName: name,
      });
    }
  }

  return warnings;
}
