import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type PayrollApprovalSnapshot = {
  version: 1;
  capturedAt: string;
  payrollNumber: string;
  payRunId: string;
  company: {
    id: string;
    legalName: string;
    operatingName: string | null;
    provinceCode: string;
    businessNumber: string | null;
    craPayrollAccount: string | null;
  };
  payPeriod: {
    id: string;
    label: string;
    startDate: string;
    endDate: string;
    payDate: string;
  };
  companySettings: {
    payrollFrequency: string | null;
    defaultPaymentMethod: string | null;
    remittanceFrequency: string | null;
    defaultVacationTreatment: string | null;
  };
  ruleVersion: {
    taxYear: number;
    /** Placeholder until versioned rule tables exist. */
    label: string;
  };
  approval: {
    approvedAt: string;
    approvedByUserId: string | null;
  };
  employees: Array<{
    employeeId: string;
    employeeNumber: string;
    name: string;
    payType: string | null;
    employmentType: string | null;
    positionTitle: string | null;
    provinceCode: string | null;
    hourlyRate: number | null;
    salaryAmount: number | null;
    perMileRate: number | null;
    pieceRate: number | null;
    paymentMethod: string | null;
    vacationPercent: number | null;
    vacationPayoutMethod: string | null;
    taxProvinceCode: string | null;
    federalTd1Cents: number | null;
    provincialTd1Cents: number | null;
    payLine: {
      regularHours: number;
      overtimeHours: number;
      miles: number;
      pieceUnits: number;
      salaryPeriodAmount: number | null;
      bonusAmount: number;
      commissionAmount: number;
      grossPreview: number | null;
    };
  }>;
};

export async function buildApprovalSnapshot(input: {
  payRunId: string;
  companyId: string;
  payrollNumber: string;
  approvedAt: Date;
  approvedByUserId: string | null;
}): Promise<PayrollApprovalSnapshot> {
  const payRun = await prisma.payRun.findFirstOrThrow({
    where: { id: input.payRunId, companyId: input.companyId },
    include: {
      payPeriod: true,
      company: {
        include: { payrollFoundation: true },
      },
      items: {
        include: {
          employee: { include: { taxProfile: true, banking: true } },
        },
      },
    },
  });

  const taxYear = payRun.taxYear ?? payRun.payPeriod.payDate.getFullYear();

  return {
    version: 1,
    capturedAt: input.approvedAt.toISOString(),
    payrollNumber: input.payrollNumber,
    payRunId: payRun.id,
    company: {
      id: payRun.company.id,
      legalName: payRun.company.legalName,
      operatingName: payRun.company.operatingName,
      provinceCode: payRun.company.provinceCode,
      businessNumber: payRun.company.businessNumber,
      craPayrollAccount: payRun.company.craPayrollAccount,
    },
    payPeriod: {
      id: payRun.payPeriod.id,
      label: payRun.payPeriod.label,
      startDate: payRun.payPeriod.startDate.toISOString(),
      endDate: payRun.payPeriod.endDate.toISOString(),
      payDate: payRun.payPeriod.payDate.toISOString(),
    },
    companySettings: {
      payrollFrequency: payRun.company.payrollFoundation?.payrollFrequency ?? null,
      defaultPaymentMethod: payRun.company.payrollFoundation?.defaultPaymentMethod ?? null,
      remittanceFrequency: payRun.company.payrollFoundation?.remittanceFrequency ?? null,
      defaultVacationTreatment: payRun.company.payrollFoundation?.defaultVacationTreatment ?? null,
    },
    ruleVersion: {
      taxYear,
      label: `foundation-tax-year-${taxYear}`,
    },
    approval: {
      approvedAt: input.approvedAt.toISOString(),
      approvedByUserId: input.approvedByUserId,
    },
    employees: payRun.items.map((item) => ({
      employeeId: item.employee.id,
      employeeNumber: item.employee.employeeNumber,
      name: `${item.employee.firstName} ${item.employee.lastName}`,
      payType: item.payType ?? item.employee.payType,
      employmentType: item.employee.employmentType,
      positionTitle: item.employee.positionTitle,
      provinceCode: item.employee.provinceCode,
      hourlyRate: item.hourlyRate != null ? Number(item.hourlyRate) : null,
      salaryAmount: item.salaryAmount != null ? Number(item.salaryAmount) : null,
      perMileRate: item.employee.perMileRate != null ? Number(item.employee.perMileRate) : null,
      pieceRate: item.pieceRate != null ? Number(item.pieceRate) : null,
      paymentMethod: item.employee.paymentMethod ?? item.employee.banking?.paymentMethod ?? null,
      vacationPercent: item.employee.vacationPercent != null ? Number(item.employee.vacationPercent) : null,
      vacationPayoutMethod: item.employee.vacationPayMethod ?? null,
      taxProvinceCode: item.employee.taxProfile?.taxProvinceCode ?? null,
      federalTd1Cents: item.employee.taxProfile?.federalTD1ClaimCents ?? null,
      provincialTd1Cents: item.employee.taxProfile?.provincialTD1ClaimCents ?? null,
      payLine: {
        regularHours: Number(item.regularHours),
        overtimeHours: Number(item.overtimeHours),
        miles: Number(item.miles),
        pieceUnits: Number(item.pieceUnits),
        salaryPeriodAmount:
          item.salaryPeriodAmount != null ? Number(item.salaryPeriodAmount) : null,
        bonusAmount: Number(item.bonusAmount),
        commissionAmount: Number(item.commissionAmount),
        grossPreview: item.grossPreview != null ? Number(item.grossPreview) : null,
      },
    })),
  };
}

export function snapshotAsJson(snapshot: PayrollApprovalSnapshot): Prisma.InputJsonValue {
  return snapshot as unknown as Prisma.InputJsonValue;
}
