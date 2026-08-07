import {
  EmployeeStatus,
  EmploymentType,
  PayType,
  type Employee,
  type Prisma,
} from "@prisma/client";
import { z } from "zod";
import {
  encryptBankAccount,
  isValidAccount,
  isValidInstitution,
  isValidTransit,
  normalizeAccount,
  normalizeInstitution,
  normalizeTransit,
} from "@/lib/canada/banking";
import { isValidCanadianPostalCode, normalizePostalCode } from "@/lib/canada/cra";
import {
  canStoreSin,
  isPlaceholderOrTemporarySin,
  normalizeSinDigits,
} from "@/lib/canada/sin";
import { encryptSin } from "@/lib/canada/sin-crypto";
import { normalizeCompensationForPayType } from "@/lib/employees/compensation-fields";
import { prisma } from "@/lib/prisma";

export const WIZARD_STEPS = [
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

export type WizardStepName = (typeof WIZARD_STEPS)[number];

export function stepIndex(name: WizardStepName): number {
  return WIZARD_STEPS.indexOf(name) + 1;
}

const earningComponentSchema = z.object({
  payType: z.nativeEnum(PayType),
  label: z.string().trim().max(80).optional().nullable(),
  rate: z.number().min(0).optional().nullable(),
  amount: z.number().min(0).optional().nullable(),
  unitLabel: z.string().trim().max(40).optional().nullable(),
  sortOrder: z.number().int().min(0).optional(),
});

const documentMetaSchema = z.object({
  title: z.string().trim().min(1).max(200),
  category: z.string().trim().max(80).default("GENERAL"),
  notes: z.string().trim().max(500).optional().nullable(),
  storagePath: z.string().trim().max(500).optional().nullable(),
});

export const wizardStepSchemas = {
  personal: z.object({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    preferredName: z.string().trim().max(80).optional().nullable(),
    email: z.string().trim().email().max(200).optional().nullable(),
    phone: z.string().trim().max(40).optional().nullable(),
    dateOfBirth: z.string().datetime().optional().nullable(),
    sin: z.string().trim().max(20).optional().nullable(),
    addressLine1: z.string().trim().max(200).optional().nullable(),
    addressLine2: z.string().trim().max(200).optional().nullable(),
    city: z.string().trim().max(100).optional().nullable(),
    provinceCode: z.string().trim().max(10).optional().nullable(),
    postalCode: z.string().trim().max(20).optional().nullable(),
    emergencyContactName: z.string().trim().max(120).optional().nullable(),
    emergencyContactPhone: z.string().trim().max(40).optional().nullable(),
    emergencyContactRelation: z.string().trim().max(80).optional().nullable(),
  }),
  employment: z.object({
    status: z.nativeEnum(EmployeeStatus).optional(),
    positionTitle: z.string().trim().max(120).optional().nullable(),
    department: z.string().trim().max(120).optional().nullable(),
    workLocation: z.string().trim().max(120).optional().nullable(),
    managerName: z.string().trim().max(120).optional().nullable(),
    employmentType: z.nativeEnum(EmploymentType).optional(),
    hireDate: z.string().datetime().optional().nullable(),
    originalHireDate: z.string().datetime().optional().nullable(),
    rehireDate: z.string().datetime().optional().nullable(),
    payrollGroup: z.string().trim().max(80).optional().nullable(),
    payGroupId: z.string().trim().max(40).optional().nullable(),
    payrollActive: z.boolean().optional(),
  }),
  items: z.object({
    selectedPayCodes: z.array(z.string().trim().min(1).max(40)).max(100).optional(),
  }),
  compensation: z.object({
    payType: z.nativeEnum(PayType).optional(),
    hourlyRate: z.number().min(0).optional().nullable(),
    defaultRegularHours: z.number().min(0).optional().nullable(),
    overtimeEligible: z.boolean().optional(),
    overtimeMultiplier: z.number().min(1).optional().nullable(),
    salaryAmount: z.number().min(0).optional().nullable(),
    perMileRate: z.number().min(0).optional().nullable(),
    pieceRate: z.number().min(0).optional().nullable(),
    pieceUnitLabel: z.string().trim().max(40).optional().nullable(),
    commissionRate: z.number().min(0).optional().nullable(),
    commissionDescription: z.string().trim().max(200).optional().nullable(),
    basePayAmount: z.number().min(0).optional().nullable(),
    payFrequency: z.string().trim().max(80).optional().nullable(),
    paymentMethod: z.string().trim().max(80).optional().nullable(),
    earningComponents: z.array(earningComponentSchema).optional(),
  }),
  tax: z.object({
    residenceProvinceCode: z.string().trim().max(10).optional().nullable(),
    employmentProvinceCode: z.string().trim().max(10).optional().nullable(),
    federalTD1ClaimCents: z.number().int().min(0).optional().nullable(),
    provincialTD1ClaimCents: z.number().int().min(0).optional().nullable(),
    taxProvinceCode: z.string().trim().max(10).optional().nullable(),
    taxYear: z.number().int().min(2000).max(2100).optional().nullable(),
    cppExempt: z.boolean().optional(),
    eiExempt: z.boolean().optional(),
    incomeTaxExempt: z.boolean().optional(),
  }),
  banking: z.object({
    paymentMethod: z.string().trim().max(80).optional().nullable(),
    institutionNumber: z.string().trim().max(10).optional().nullable(),
    transitNumber: z.string().trim().max(10).optional().nullable(),
    accountNumber: z.string().trim().max(30).optional().nullable(),
    accountType: z.string().trim().max(40).optional().nullable(),
  }),
  vacation: z.object({
    vacationPercent: z.number().min(0).max(100).optional().nullable(),
    vacationPayMethod: z.string().trim().max(80).optional().nullable(),
    vacationOpeningBalance: z.number().min(0).optional().nullable(),
    vacationAccrualBasis: z.string().trim().max(80).optional().nullable(),
    vacationAnniversaryDate: z.string().datetime().optional().nullable(),
    vacationCarryForward: z.boolean().optional(),
  }),
  documents: z.object({
    documents: z.array(documentMetaSchema).optional(),
  }),
  review: z.object({}),
};

export type WizardStepPayload = {
  [K in WizardStepName]: z.infer<(typeof wizardStepSchemas)[K]>;
};

function parseDate(value: string | null | undefined) {
  return value ? new Date(value) : undefined;
}

export async function applyWizardStep(
  employeeId: string,
  step: WizardStepName,
  payload: unknown,
) {
  const schema = wizardStepSchemas[step];
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false as const, error: "Invalid wizard step data." };
  }

  const data = parsed.data as Record<string, unknown>;
  const employeeUpdate: Prisma.EmployeeUpdateInput = {
    wizardStep: Math.max(stepIndex(step), 1),
  };

  if (step === "personal") {
    const p = data as WizardStepPayload["personal"];
    if (p.postalCode && !isValidCanadianPostalCode(p.postalCode)) {
      return { ok: false as const, error: "Invalid postal code." };
    }
    Object.assign(employeeUpdate, {
      firstName: p.firstName,
      lastName: p.lastName,
      preferredName: p.preferredName,
      email: p.email,
      phone: p.phone,
      dateOfBirth: parseDate(p.dateOfBirth),
      addressLine1: p.addressLine1,
      addressLine2: p.addressLine2,
      city: p.city,
      provinceCode: p.provinceCode,
      postalCode: p.postalCode ? normalizePostalCode(p.postalCode) : p.postalCode,
      emergencyContactName: p.emergencyContactName,
      emergencyContactPhone: p.emergencyContactPhone,
      emergencyContactRelation: p.emergencyContactRelation,
    });
    if (p.sin?.trim()) {
      const raw = p.sin.trim();
      if (!canStoreSin(raw)) {
        return { ok: false as const, error: "Invalid SIN format." };
      }
      const digits = normalizeSinDigits(raw);
      if (digits.length === 9) {
        const encrypted = encryptSin(digits, { allowTemporary: true });
        Object.assign(employeeUpdate, {
          sinCiphertext: encrypted.sinCiphertext,
          sinLast3: encrypted.sinLast3,
          sinHash: encrypted.sinHash,
          sinNeedsVerification: encrypted.sinNeedsVerification,
        });
      } else if (isPlaceholderOrTemporarySin(raw)) {
        Object.assign(employeeUpdate, {
          sinCiphertext: null,
          sinLast3: null,
          sinHash: null,
          sinNeedsVerification: true,
        });
      }
    }
  }

  if (step === "employment") {
    const e = data as WizardStepPayload["employment"];
    if (e.payGroupId) {
      const employee = await prisma.employee.findUnique({
        where: { id: employeeId },
        select: { companyId: true },
      });
      const owned = employee
        ? await prisma.payGroup.findFirst({
            where: { id: e.payGroupId, companyId: employee.companyId },
            select: { id: true },
          })
        : null;
      if (!owned) {
        return { ok: false as const, error: "Invalid pay group." };
      }
    }
    Object.assign(employeeUpdate, {
      status: e.status,
      positionTitle: e.positionTitle,
      department: e.department,
      workLocation: e.workLocation,
      managerName: e.managerName,
      employmentType: e.employmentType,
      hireDate: parseDate(e.hireDate),
      originalHireDate: parseDate(e.originalHireDate),
      rehireDate: parseDate(e.rehireDate),
      payrollGroup: e.payrollGroup,
      payrollActive: e.payrollActive,
      ...(e.payGroupId !== undefined
        ? e.payGroupId
          ? { payGroup: { connect: { id: e.payGroupId } } }
          : { payGroup: { disconnect: true } }
        : {}),
    });
  }

  if (step === "items") {
    const i = data as WizardStepPayload["items"];
    Object.assign(employeeUpdate, {
      selectedPayCodes: i.selectedPayCodes ?? [],
    });
  }

  if (step === "compensation") {
    const c = data as WizardStepPayload["compensation"];
    const normalized = normalizeCompensationForPayType({
      payType: c.payType ?? PayType.HOURLY,
      hourlyRate: c.hourlyRate,
      defaultRegularHours: c.defaultRegularHours,
      overtimeEligible: c.overtimeEligible,
      overtimeMultiplier: c.overtimeMultiplier,
      salaryAmount: c.salaryAmount,
      perMileRate: c.perMileRate,
      pieceRate: c.pieceRate,
      pieceUnitLabel: c.pieceUnitLabel,
      commissionRate: c.commissionRate,
      commissionDescription: c.commissionDescription,
      basePayAmount: c.basePayAmount,
    });
    Object.assign(employeeUpdate, {
      ...normalized,
      payFrequency: c.payFrequency,
      paymentMethod: c.paymentMethod,
    });
  }

  if (step === "vacation") {
    const v = data as WizardStepPayload["vacation"];
    Object.assign(employeeUpdate, {
      vacationPercent: v.vacationPercent,
      vacationPayMethod: v.vacationPayMethod,
      vacationOpeningBalance: v.vacationOpeningBalance,
      vacationAccrualBasis: v.vacationAccrualBasis,
      vacationAnniversaryDate: parseDate(v.vacationAnniversaryDate),
      vacationCarryForward: v.vacationCarryForward,
    });
  }

  try {
  await prisma.$transaction(async (tx) => {
    await tx.employee.update({ where: { id: employeeId }, data: employeeUpdate });

    if (step === "personal") {
      const p = data as WizardStepPayload["personal"];
      if (p.sin?.trim()) {
        const digits = normalizeSinDigits(p.sin);
        const masked = `*** *** ${digits.slice(-3)}`;
        await tx.employeeTaxProfile.upsert({
          where: { employeeId },
          update: { sinMasked: masked },
          create: {
            employeeId,
            sinMasked: masked,
            taxYear: new Date().getFullYear(),
            taxProvinceCode: p.provinceCode,
          },
        });
      }
    }

    if (step === "compensation") {
      const c = data as WizardStepPayload["compensation"];
      if (c.earningComponents) {
        await tx.employeeEarningComponent.deleteMany({ where: { employeeId } });
        if (c.earningComponents.length > 0) {
          await tx.employeeEarningComponent.createMany({
            data: c.earningComponents.map((comp, idx) => ({
              employeeId,
              payType: comp.payType,
              label: comp.label,
              rate: comp.rate,
              amount: comp.amount,
              unitLabel: comp.unitLabel,
              sortOrder: comp.sortOrder ?? idx,
            })),
          });
        }
      }
    }

    if (step === "tax") {
      const t = data as WizardStepPayload["tax"];
      await tx.employeeTaxProfile.upsert({
        where: { employeeId },
        update: {
          residenceProvinceCode: t.residenceProvinceCode,
          employmentProvinceCode: t.employmentProvinceCode,
          federalTD1ClaimCents: t.federalTD1ClaimCents,
          provincialTD1ClaimCents: t.provincialTD1ClaimCents,
          taxProvinceCode: t.taxProvinceCode,
          taxYear: t.taxYear ?? new Date().getFullYear(),
          cppExempt: t.cppExempt,
          eiExempt: t.eiExempt,
          incomeTaxExempt: t.incomeTaxExempt,
        },
        create: {
          employeeId,
          residenceProvinceCode: t.residenceProvinceCode,
          employmentProvinceCode: t.employmentProvinceCode,
          federalTD1ClaimCents: t.federalTD1ClaimCents,
          provincialTD1ClaimCents: t.provincialTD1ClaimCents,
          taxProvinceCode: t.taxProvinceCode,
          taxYear: t.taxYear ?? new Date().getFullYear(),
          cppExempt: t.cppExempt ?? false,
          eiExempt: t.eiExempt ?? false,
          incomeTaxExempt: t.incomeTaxExempt ?? false,
        },
      });
    }

    if (step === "banking") {
      const b = data as WizardStepPayload["banking"];
      const inst = b.institutionNumber ? normalizeInstitution(b.institutionNumber) : null;
      const transit = b.transitNumber ? normalizeTransit(b.transitNumber) : null;
      const accountRaw = b.accountNumber ? normalizeAccount(b.accountNumber) : null;
      if (inst && !isValidInstitution(inst)) {
        throw new Error("INVALID_INSTITUTION");
      }
      if (transit && !isValidTransit(transit)) {
        throw new Error("INVALID_TRANSIT");
      }
      if (accountRaw && !isValidAccount(accountRaw)) {
        throw new Error("INVALID_ACCOUNT");
      }
      const bankUpdate: Prisma.EmployeeBankingUpdateInput = {
        paymentMethod: b.paymentMethod,
        institutionNumber: inst,
        transitNumber: transit,
        accountType: b.accountType,
      };
      const bankCreate: Prisma.EmployeeBankingUncheckedCreateInput = {
        employeeId,
        paymentMethod: b.paymentMethod,
        institutionNumber: inst,
        transitNumber: transit,
        accountType: b.accountType,
      };
      if (accountRaw) {
        const enc = encryptBankAccount(accountRaw);
        Object.assign(bankUpdate, enc);
        Object.assign(bankCreate, enc);
      }
      await tx.employeeBanking.upsert({
        where: { employeeId },
        update: bankUpdate,
        create: bankCreate,
      });
    }

    if (step === "documents") {
      const d = data as WizardStepPayload["documents"];
      if (d.documents?.length) {
        await tx.employeeDocument.createMany({
          data: d.documents.map((doc) => ({
            employeeId,
            title: doc.title,
            category: doc.category,
            notes: doc.notes,
            storagePath: doc.storagePath,
          })),
        });
      }
    }
  });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("INVALID_")) {
      return { ok: false as const, error: "Invalid banking details." };
    }
    throw err;
  }

  return { ok: true as const, wizardStep: stepIndex(step) };
}

export function validateFinalizeRequired(employee: Employee & {
  taxProfile?: { sinMasked: string | null } | null;
  banking?: { accountCiphertext: string | null } | null;
}) {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!employee.firstName?.trim()) errors.push("First name is required.");
  if (!employee.lastName?.trim()) errors.push("Last name is required.");
  if (!employee.hireDate) errors.push("Hire date is required.");
  if (!employee.positionTitle?.trim()) errors.push("Position is required.");
  // SIN is not a hard blocker — employers often hire before SIN is issued.
  if (!employee.sinCiphertext && !employee.taxProfile?.sinMasked) {
    warnings.push("SIN requires verification before year-end filing.");
  } else if ((employee as { sinNeedsVerification?: boolean }).sinNeedsVerification) {
    warnings.push("SIN requires verification before year-end filing.");
  }
  return { errors, warnings };
}

export async function finalizeEmployee(employeeId: string) {
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { taxProfile: true, banking: true, earningComponents: true },
  });
  if (!employee) return { ok: false as const, error: "Employee not found." };

  const { errors, warnings } = validateFinalizeRequired(employee);
  if (errors.length) {
    return { ok: false as const, error: errors.join(" "), errors, warnings };
  }

  const status =
    employee.status === EmployeeStatus.DRAFT ? EmployeeStatus.ACTIVE : employee.status;
  const hireDate = employee.hireDate ?? new Date();

  await prisma.$transaction(async (tx) => {
    await tx.employee.update({
      where: { id: employeeId },
      data: {
        isDraft: false,
        status,
        wizardStep: stepIndex("review"),
        hireDate: employee.hireDate ?? hireDate,
      },
    });

    await tx.employment.create({
      data: {
        employeeId,
        effectiveFrom: hireDate,
        positionTitle: employee.positionTitle,
        employmentType: employee.employmentType,
        payType: employee.payType,
        hourlyRate: employee.hourlyRate,
        salaryAmount: employee.salaryAmount,
        provinceCode: employee.provinceCode,
      },
    });

    if (!employee.taxProfile) {
      await tx.employeeTaxProfile.create({
        data: {
          employeeId,
          sinMasked: employee.sinLast3 ? `*** *** ${employee.sinLast3}` : null,
          taxYear: new Date().getFullYear(),
          taxProvinceCode: employee.provinceCode,
        },
      });
    } else if (employee.sinLast3 && !employee.taxProfile.sinMasked) {
      await tx.employeeTaxProfile.update({
        where: { employeeId },
        data: { sinMasked: `*** *** ${employee.sinLast3}` },
      });
    }

    if (!employee.banking) {
      await tx.employeeBanking.create({ data: { employeeId } });
    }
  });

  return { ok: true as const, warnings };
}
