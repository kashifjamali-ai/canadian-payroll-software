import type {
  Employee,
  EmployeeBanking,
  EmployeeDocument,
  EmployeeEarningComponent,
  EmployeeNote,
  EmployeeTaxProfile,
  Employment,
} from "@prisma/client";
import { maskSin } from "@/lib/canada/sin";
import { buildEmployeeMissingChecklist } from "@/lib/employees/missing-checklist";

type EmployeeWithRelations = Employee & {
  employments?: Employment[];
  earningComponents?: EmployeeEarningComponent[];
  banking?: EmployeeBanking | null;
  taxProfile?: EmployeeTaxProfile | null;
  documents?: EmployeeDocument[];
  notes?: EmployeeNote[];
  vacationBalances?: Array<{
    calendarYear: number;
    accruedHours: unknown;
    usedHours: unknown;
  }>;
};

export function serializeEmployeeList(
  employee: Employee & {
    payGroup?: { id: string; name: string } | null;
    banking?: EmployeeBanking | null;
    taxProfile?: EmployeeTaxProfile | null;
  },
) {
  // Drafts are drafts — never surface a contradictory ACTIVE badge beside isDraft.
  const displayStatus = employee.isDraft ? "DRAFT" : employee.status;
  const missingChecklist = buildEmployeeMissingChecklist({
    id: employee.id,
    isDraft: employee.isDraft,
    status: displayStatus,
    payGroupId: employee.payGroupId,
    hireDate: employee.hireDate,
    positionTitle: employee.positionTitle,
    payType: employee.payType,
    hourlyRate: employee.hourlyRate != null ? Number(employee.hourlyRate) : null,
    salaryAmount: employee.salaryAmount != null ? Number(employee.salaryAmount) : null,
    commissionRate: employee.commissionRate != null ? Number(employee.commissionRate) : null,
    perMileRate: employee.perMileRate != null ? Number(employee.perMileRate) : null,
    pieceRate: employee.pieceRate != null ? Number(employee.pieceRate) : null,
    sinLast3: employee.sinLast3,
    sinCiphertext: employee.sinCiphertext,
    sinNeedsVerification: (employee as { sinNeedsVerification?: boolean }).sinNeedsVerification,
    vacationPercent: employee.vacationPercent != null ? Number(employee.vacationPercent) : null,
    vacationPayMethod: employee.vacationPayMethod,
    banking: employee.banking,
    taxProfile: employee.taxProfile,
  });
  return {
    id: employee.id,
    employeeNumber: employee.employeeNumber,
    firstName: employee.firstName,
    lastName: employee.lastName,
    preferredName: employee.preferredName,
    name: `${employee.firstName} ${employee.lastName}`,
    status: displayStatus,
    isDraft: employee.isDraft,
    positionTitle: employee.positionTitle,
    department: employee.department,
    employmentType: employee.employmentType,
    payType: employee.payType,
    hourlyRate: employee.hourlyRate ? Number(employee.hourlyRate) : null,
    salaryAmount: employee.salaryAmount ? Number(employee.salaryAmount) : null,
    commissionRate: employee.commissionRate ? Number(employee.commissionRate) : null,
    perMileRate: employee.perMileRate ? Number(employee.perMileRate) : null,
    lastPayrollDate: employee.lastPayrollDate?.toISOString() ?? null,
    hireDate: employee.hireDate?.toISOString() ?? null,
    payrollActive: employee.payrollActive,
    payGroupId: employee.payGroupId ?? null,
    payGroupName: employee.payGroup?.name ?? null,
    missingChecklist,
  };
}

export function serializeEmployeeDetail(employee: EmployeeWithRelations) {
  const currentEmployment =
    employee.employments?.find((e) => !e.effectiveTo) ?? employee.employments?.[0] ?? null;
  const displayStatus = employee.isDraft ? "DRAFT" : employee.status;
  const missingChecklist = buildEmployeeMissingChecklist({
    id: employee.id,
    isDraft: employee.isDraft,
    status: displayStatus,
    payGroupId: (employee as { payGroupId?: string | null }).payGroupId ?? null,
    hireDate: employee.hireDate,
    positionTitle: employee.positionTitle,
    payType: employee.payType,
    hourlyRate: employee.hourlyRate != null ? Number(employee.hourlyRate) : null,
    salaryAmount: employee.salaryAmount != null ? Number(employee.salaryAmount) : null,
    commissionRate: employee.commissionRate != null ? Number(employee.commissionRate) : null,
    perMileRate: employee.perMileRate != null ? Number(employee.perMileRate) : null,
    pieceRate: employee.pieceRate != null ? Number(employee.pieceRate) : null,
    sinLast3: employee.sinLast3,
    sinCiphertext: employee.sinCiphertext,
    sinNeedsVerification: (employee as { sinNeedsVerification?: boolean }).sinNeedsVerification,
    vacationPercent: employee.vacationPercent != null ? Number(employee.vacationPercent) : null,
    vacationPayMethod: employee.vacationPayMethod,
    banking: employee.banking,
    taxProfile: employee.taxProfile,
  });

  return {
    id: employee.id,
    employeeNumber: employee.employeeNumber,
    firstName: employee.firstName,
    lastName: employee.lastName,
    preferredName: employee.preferredName,
    email: employee.email,
    phone: employee.phone,
    dateOfBirth: employee.dateOfBirth?.toISOString() ?? null,
    sinMasked: employee.sinLast3 ? maskSin(employee.sinLast3) : null,
    sinNeedsVerification: Boolean(
      (employee as { sinNeedsVerification?: boolean }).sinNeedsVerification,
    ) || !employee.sinLast3,
    addressLine1: employee.addressLine1,
    addressLine2: employee.addressLine2,
    city: employee.city,
    provinceCode: employee.provinceCode,
    postalCode: employee.postalCode,
    status: displayStatus,
    isDraft: employee.isDraft,
    missingChecklist,
    wizardStep: employee.wizardStep,
    positionTitle: employee.positionTitle,
    department: employee.department,
    workLocation: employee.workLocation,
    managerName: employee.managerName,
    employmentType: employee.employmentType,
    payType: employee.payType,
    hourlyRate: employee.hourlyRate ? Number(employee.hourlyRate) : null,
    salaryAmount: employee.salaryAmount ? Number(employee.salaryAmount) : null,
    perMileRate: employee.perMileRate ? Number(employee.perMileRate) : null,
    pieceRate: employee.pieceRate ? Number(employee.pieceRate) : null,
    pieceUnitLabel: employee.pieceUnitLabel,
    commissionRate: employee.commissionRate ? Number(employee.commissionRate) : null,
    commissionDescription: employee.commissionDescription,
    basePayAmount: employee.basePayAmount ? Number(employee.basePayAmount) : null,
    defaultRegularHours: employee.defaultRegularHours
      ? Number(employee.defaultRegularHours)
      : null,
    overtimeEligible: employee.overtimeEligible,
    overtimeMultiplier: employee.overtimeMultiplier
      ? Number(employee.overtimeMultiplier)
      : null,
    payFrequency: employee.payFrequency,
    paymentMethod: employee.paymentMethod,
    payrollGroup: employee.payrollGroup,
    payGroupId: (employee as { payGroupId?: string | null }).payGroupId ?? null,
    selectedPayCodes: Array.isArray((employee as { selectedPayCodes?: unknown }).selectedPayCodes)
      ? ((employee as { selectedPayCodes: string[] }).selectedPayCodes)
      : [],
    payrollActive: employee.payrollActive,
    hireDate: employee.hireDate?.toISOString() ?? null,
    originalHireDate: employee.originalHireDate?.toISOString() ?? null,
    rehireDate: employee.rehireDate?.toISOString() ?? null,
    terminationDate: employee.terminationDate?.toISOString() ?? null,
    lastPayrollDate: employee.lastPayrollDate?.toISOString() ?? null,
    emergencyContactName: employee.emergencyContactName,
    emergencyContactPhone: employee.emergencyContactPhone,
    emergencyContactRelation: employee.emergencyContactRelation,
    vacationPercent: employee.vacationPercent ? Number(employee.vacationPercent) : null,
    vacationPayMethod: employee.vacationPayMethod,
    vacationOpeningBalance: employee.vacationOpeningBalance
      ? Number(employee.vacationOpeningBalance)
      : null,
    vacationAccrualBasis: employee.vacationAccrualBasis,
    vacationAnniversaryDate: employee.vacationAnniversaryDate?.toISOString() ?? null,
    vacationCarryForward: employee.vacationCarryForward,
    // Same field pay stubs will read for accrued vs paid-each-period presentation.
    vacationAccruedBalanceHours: (() => {
      const year = new Date().getFullYear();
      const row =
        employee.vacationBalances?.find((b) => b.calendarYear === year) ??
        employee.vacationBalances?.[0];
      if (row) {
        return Math.max(0, Number(row.accruedHours || 0) - Number(row.usedHours || 0));
      }
      return employee.vacationOpeningBalance != null
        ? Number(employee.vacationOpeningBalance)
        : 0;
    })(),
    earningComponents: (employee.earningComponents ?? []).map((c) => ({
      id: c.id,
      payType: c.payType,
      label: c.label,
      rate: c.rate ? Number(c.rate) : null,
      amount: c.amount ? Number(c.amount) : null,
      unitLabel: c.unitLabel,
      sortOrder: c.sortOrder,
    })),
    employment: currentEmployment
      ? {
          id: currentEmployment.id,
          effectiveFrom: currentEmployment.effectiveFrom.toISOString(),
          effectiveTo: currentEmployment.effectiveTo?.toISOString() ?? null,
          positionTitle: currentEmployment.positionTitle,
          employmentType: currentEmployment.employmentType,
          payType: currentEmployment.payType,
          hourlyRate: currentEmployment.hourlyRate ? Number(currentEmployment.hourlyRate) : null,
          salaryAmount: currentEmployment.salaryAmount
            ? Number(currentEmployment.salaryAmount)
            : null,
          provinceCode: currentEmployment.provinceCode,
        }
      : null,
    banking: employee.banking
      ? {
          paymentMethod: employee.banking.paymentMethod,
          institutionNumber: employee.banking.institutionNumber,
          transitNumber: employee.banking.transitNumber,
          accountNumberMasked: employee.banking.accountNumberMasked,
          accountType: employee.banking.accountType,
          hasAccount: Boolean(employee.banking.accountCiphertext),
        }
      : null,
    taxProfile: employee.taxProfile
      ? {
          sinMasked:
            employee.taxProfile.sinMasked ?? maskSin(employee.sinLast3),
          residenceProvinceCode: employee.taxProfile.residenceProvinceCode,
          employmentProvinceCode: employee.taxProfile.employmentProvinceCode,
          federalTD1ClaimCents: employee.taxProfile.federalTD1ClaimCents,
          provincialTD1ClaimCents: employee.taxProfile.provincialTD1ClaimCents,
          taxProvinceCode: employee.taxProfile.taxProvinceCode,
          taxYear: employee.taxProfile.taxYear,
          cppExempt: employee.taxProfile.cppExempt,
          eiExempt: employee.taxProfile.eiExempt,
          incomeTaxExempt: employee.taxProfile.incomeTaxExempt,
        }
      : null,
    documents: (employee.documents ?? []).map((doc) => ({
      id: doc.id,
      title: doc.title,
      category: doc.category,
      notes: doc.notes,
      storagePath: doc.storagePath,
      uploadedAt: doc.uploadedAt.toISOString(),
    })),
    notes: (employee.notes ?? []).map((note) => ({
      id: note.id,
      body: note.body,
      createdAt: note.createdAt.toISOString(),
    })),
  };
}

export function serializeEmployeeWizardResume(employee: EmployeeWithRelations) {
  return serializeEmployeeDetail(employee);
}
