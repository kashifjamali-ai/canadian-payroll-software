/**
 * Sprint 2 estimate pay stub builder.
 * Uses mock statutory preview + YTD estimates until Sprint 3/4 engine ledgers.
 */

import { mockStatutoryPreview } from "@/lib/payroll/mock-calc";
import {
  addCurrentPeriodToYtd,
  estimateYtdForEmployees,
} from "@/lib/payroll/ytd-estimates";
import {
  vacationAccruedForPeriod,
  vacationPayoutForPeriod,
} from "@/lib/payroll/vacation-pay";
import { prisma } from "@/lib/prisma";

export type PayStubPayload = {
  estimateOnly: true;
  payRunId: string;
  payrollNumber: string | null;
  company: {
    legalName: string;
    operatingName: string | null;
    businessNumber: string | null;
    craPayrollAccount: string | null;
    addressLine1: string | null;
    addressLine2: string | null;
    city: string | null;
    provinceCode: string | null;
    postalCode: string | null;
  };
  employee: {
    id: string;
    name: string;
    employeeNumber: string;
    payType: string;
    provinceCode: string | null;
    sinMasked: string;
    paymentMethod: string | null;
    accountLast4: string | null;
  };
  period: {
    label: string;
    startDate: string;
    endDate: string;
    payDate: string;
  };
  current: {
    grossPay: number;
    cpp: number;
    ei: number;
    tax: number;
    federalTax: number;
    provincialTax: number;
    deductions: number;
    netPay: number;
    hoursOrUnits: number | null;
    rateDisplay: string | null;
    earningsDescription: string;
    vacation: {
      method: string | null;
      percent: number | null;
      accrued: number;
      payout: number;
      runningBalance: number | null;
    };
    employerCpp: number;
    employerEi: number;
  };
  ytd: {
    calendarYear: number;
    grossPay: number;
    cpp: number;
    ei: number;
    tax: number;
    federalTax: number;
    provincialTax: number;
    netPay: number;
  };
};

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function rateDisplay(item: {
  payType: string | null;
  hourlyRate: unknown;
  salaryAmount: unknown;
  pieceRate: unknown;
  employee: {
    payType: string;
    hourlyRate: unknown;
    salaryAmount: unknown;
    perMileRate: unknown;
    pieceRate: unknown;
    commissionRate?: unknown;
  };
}) {
  const payType = item.payType || item.employee.payType;
  if (payType === "COMMISSION") {
    const n = Number(item.employee.commissionRate || 0);
    if (n <= 0) return null;
    const pct = n > 1 ? n : Math.round(n * 10000) / 100;
    return `${pct}%`;
  }
  const value =
    payType === "SALARY"
      ? Number(item.salaryAmount ?? item.employee.salaryAmount ?? 0)
      : payType === "PER_MILE"
        ? Number(item.employee.perMileRate ?? 0)
        : payType === "PIECEWORK"
          ? Number(item.pieceRate ?? item.employee.pieceRate ?? 0)
          : Number(item.hourlyRate ?? item.employee.hourlyRate ?? 0);
  return value > 0
    ? new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(value)
    : null;
}

function hoursOrUnits(item: {
  payType: string | null;
  regularHours: unknown;
  miles: unknown;
  pieceUnits: unknown;
  commissionAmount: unknown;
  employee: { payType: string };
}) {
  const payType = item.payType || item.employee.payType;
  if (payType === "SALARY") return null;
  if (payType === "PER_MILE") return Number(item.miles || 0);
  if (payType === "PIECEWORK") return Number(item.pieceUnits || 0);
  if (payType === "COMMISSION") return Number(item.commissionAmount || 0);
  return Number(item.regularHours || 0);
}

function earningsDescription(payType: string) {
  switch (payType) {
    case "SALARY":
      return "Regular salary";
    case "HOURLY":
      return "Regular hours";
    case "PER_MILE":
      return "Mileage";
    case "PIECEWORK":
      return "Piece work";
    case "COMMISSION":
      return "Commission";
    default:
      return "Earnings";
  }
}

export async function buildPayStubPayload(input: {
  companyId: string;
  payRunId: string;
  employeeId: string;
}): Promise<PayStubPayload | null> {
  const payRun = await prisma.payRun.findFirst({
    where: { id: input.payRunId, companyId: input.companyId },
    include: {
      payPeriod: true,
      company: true,
      items: {
        where: { employeeId: input.employeeId },
        include: {
          employee: {
            include: {
              banking: true,
              vacationBalances: { orderBy: { calendarYear: "desc" }, take: 2 },
            },
          },
        },
      },
    },
  });
  if (!payRun || payRun.items.length === 0) return null;

  const item = payRun.items[0]!;
  const employee = item.employee;
  const gross = Number(item.grossPreview || 0);
  const statutory = mockStatutoryPreview(gross);
  const deductions = Number(item.deductionAmount || 0);
  const net = Math.max(0, statutory.netPay - deductions);
  const federalTax = round2(statutory.tax * 0.6);
  const provincialTax = round2(statutory.tax - federalTax);

  const calendarYear = payRun.payPeriod.payDate.getFullYear();
  const prior = await estimateYtdForEmployees({
    companyId: input.companyId,
    employeeIds: [employee.id],
    calendarYear,
    excludePayRunId: payRun.id,
  });
  const ytd = addCurrentPeriodToYtd(prior.get(employee.id)!, {
    gross,
    cpp: statutory.cpp,
    ei: statutory.ei,
    tax: statutory.tax,
    net,
  });

  const vacMethod = employee.vacationPayMethod ?? null;
  const vacPercent =
    employee.vacationPercent != null ? Number(employee.vacationPercent) : null;
  const baseEarnings = Math.max(0, gross - Number(item.vacationPayout || 0));
  const vacPayout = vacationPayoutForPeriod({
    method: vacMethod,
    vacationPercent: vacPercent,
    baseEarnings,
  });
  const vacAccrued = vacationAccruedForPeriod({
    method: vacMethod,
    vacationPercent: vacPercent,
    baseEarnings,
  });
  const yearBal =
    employee.vacationBalances?.find((b) => b.calendarYear === calendarYear) ??
    employee.vacationBalances?.[0];
  const runningBalance = yearBal
    ? Number(yearBal.accruedHours || 0) - Number(yearBal.usedHours || 0)
    : employee.vacationOpeningBalance != null
      ? Number(employee.vacationOpeningBalance)
      : null;

  const sinLast3 = employee.sinLast3 || "•••";
  const accountMasked = employee.banking?.accountNumberMasked || null;
  const accountLast4 =
    accountMasked && accountMasked.length >= 4
      ? accountMasked.slice(-4)
      : null;

  // Persist lightweight PayStatement so approve/history can show stubs exist.
  await prisma.payStatement.upsert({
    where: {
      payRunId_employeeId: { payRunId: payRun.id, employeeId: employee.id },
    },
    create: {
      payRunId: payRun.id,
      employeeId: employee.id,
      grossPay: gross,
      netPay: net,
      issuedAt: payRun.approvedAt ?? payRun.completedAt ?? new Date(),
    },
    update: {
      grossPay: gross,
      netPay: net,
    },
  });

  await prisma.yearToDateTotal.upsert({
    where: {
      employeeId_calendarYear: {
        employeeId: employee.id,
        calendarYear,
      },
    },
    create: {
      employeeId: employee.id,
      calendarYear,
      provinceCode: employee.provinceCode,
      grossPay: ytd.grossPay,
      cpp: ytd.cpp,
      ei: ytd.ei,
      federalTax: round2(ytd.tax * 0.6),
      provincialTax: round2(ytd.tax * 0.4),
      netPay: ytd.netPay,
    },
    update: {
      provinceCode: employee.provinceCode,
      grossPay: ytd.grossPay,
      cpp: ytd.cpp,
      ei: ytd.ei,
      federalTax: round2(ytd.tax * 0.6),
      provincialTax: round2(ytd.tax * 0.4),
      netPay: ytd.netPay,
    },
  });

  return {
    estimateOnly: true,
    payRunId: payRun.id,
    payrollNumber: payRun.payrollNumber,
    company: {
      legalName: payRun.company.legalName,
      operatingName: payRun.company.operatingName,
      businessNumber: payRun.company.businessNumber,
      craPayrollAccount: payRun.company.craPayrollAccount,
      addressLine1: payRun.company.addressLine1,
      addressLine2: payRun.company.addressLine2,
      city: payRun.company.city,
      provinceCode: payRun.company.provinceCode,
      postalCode: payRun.company.postalCode,
    },
    employee: {
      id: employee.id,
      name: `${employee.firstName} ${employee.lastName}`,
      employeeNumber: employee.employeeNumber,
      payType: item.payType || employee.payType,
      provinceCode: employee.provinceCode,
      sinMasked: `SIN ***  *** ${sinLast3}`,
      paymentMethod: employee.paymentMethod,
      accountLast4,
    },
    period: {
      label: payRun.payPeriod.label,
      startDate: payRun.payPeriod.startDate.toISOString(),
      endDate: payRun.payPeriod.endDate.toISOString(),
      payDate: payRun.payPeriod.payDate.toISOString(),
    },
    current: {
      grossPay: round2(gross),
      cpp: statutory.cpp,
      ei: statutory.ei,
      tax: statutory.tax,
      federalTax,
      provincialTax,
      deductions: round2(deductions),
      netPay: round2(net),
      hoursOrUnits: hoursOrUnits(item),
      rateDisplay: rateDisplay(item),
      earningsDescription: earningsDescription(item.payType || employee.payType),
      vacation: {
        method: vacMethod,
        percent: vacPercent,
        accrued: vacAccrued,
        payout: vacPayout,
        runningBalance,
      },
      employerCpp: statutory.cpp,
      employerEi: round2(statutory.ei * 1.4),
    },
    ytd: {
      calendarYear: ytd.calendarYear,
      grossPay: ytd.grossPay,
      cpp: ytd.cpp,
      ei: ytd.ei,
      tax: ytd.tax,
      federalTax: round2(ytd.tax * 0.6),
      provincialTax: round2(ytd.tax * 0.4),
      netPay: ytd.netPay,
    },
  };
}
