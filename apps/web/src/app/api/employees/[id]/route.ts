import { EmployeeStatus, EmploymentType, PayType } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { encryptBankAccount, maskAccount } from "@/lib/canada/banking";
import { maskSin } from "@/lib/canada/sin";
import { normalizeCompensationForPayType } from "@/lib/employees/compensation-fields";
import {
  recordEmployeeFieldChanges,
  snapshotFromEmployee,
} from "@/lib/employees/field-history";
import { serializeEmployeeDetail } from "@/lib/employees/serialize";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const employee = await prisma.employee.findFirst({
    where: { id, companyId: ctx!.activeCompany.id },
    include: {
      employments: { orderBy: { effectiveFrom: "desc" } },
      earningComponents: { orderBy: { sortOrder: "asc" } },
      banking: true,
      taxProfile: true,
      documents: { orderBy: { uploadedAt: "desc" } },
      notes: { orderBy: { createdAt: "desc" } },
      vacationBalances: { orderBy: { calendarYear: "desc" } },
    },
  });

  if (!employee) return jsonError("Employee not found.", 404);
  return jsonOk({ employee: serializeEmployeeDetail(employee) });
}

const patchSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  preferredName: z.string().trim().max(80).optional().nullable(),
  email: z.string().trim().email().max(200).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  addressLine1: z.string().trim().max(200).optional().nullable(),
  addressLine2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  provinceCode: z.string().trim().max(10).optional().nullable(),
  postalCode: z.string().trim().max(20).optional().nullable(),
  positionTitle: z.string().trim().max(120).optional().nullable(),
  employmentType: z.nativeEnum(EmploymentType).optional(),
  payGroupId: z.string().trim().min(1).max(40).optional().nullable(),
  payType: z.nativeEnum(PayType).optional(),
  hourlyRate: z.number().min(0).optional().nullable(),
  salaryAmount: z.number().min(0).optional().nullable(),
  commissionRate: z.number().min(0).optional().nullable(),
  commissionDescription: z.string().trim().max(200).optional().nullable(),
  pieceRate: z.number().min(0).optional().nullable(),
  pieceUnitLabel: z.string().trim().max(40).optional().nullable(),
  perMileRate: z.number().min(0).optional().nullable(),
  defaultRegularHours: z.number().min(0).optional().nullable(),
  overtimeMultiplier: z.number().min(1).optional().nullable(),
  overtimeEligible: z.boolean().optional().nullable(),
  basePayAmount: z.number().min(0).optional().nullable(),
  hireDate: z.string().datetime().optional().nullable(),
  terminationDate: z.string().datetime().optional().nullable(),
  emergencyContactName: z.string().trim().max(120).optional().nullable(),
  emergencyContactPhone: z.string().trim().max(40).optional().nullable(),
  emergencyContactRelation: z.string().trim().max(80).optional().nullable(),
  vacationPercent: z.number().min(0).max(100).optional().nullable(),
  vacationPayMethod: z.string().trim().max(80).optional().nullable(),
  status: z.nativeEnum(EmployeeStatus).optional(),
  banking: z
    .object({
      institutionNumber: z.string().trim().max(10).optional().nullable(),
      transitNumber: z.string().trim().max(10).optional().nullable(),
      accountNumber: z.string().trim().max(30).optional().nullable(),
    })
    .optional(),
  taxProfile: z
    .object({
      sin: z.string().trim().max(20).optional().nullable(),
      federalTD1ClaimCents: z.number().int().min(0).optional().nullable(),
      provincialTD1ClaimCents: z.number().int().min(0).optional().nullable(),
      taxProvinceCode: z.string().trim().max(10).optional().nullable(),
      taxYear: z.number().int().min(2000).max(2100).optional().nullable(),
    })
    .optional(),
});

export async function PATCH(request: Request, context: RouteContext) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { id } = await context.params;
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const existing = await prisma.employee.findFirst({
    where: { id, companyId: ctx!.activeCompany.id },
    include: { banking: true, taxProfile: true },
  });
  if (!existing) return jsonError("Employee not found.", 404);

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid employee data.");

  const data = parsed.data;
  const companyId = ctx!.activeCompany.id;
  const previousStatus = existing.status;
  const beforeSnapshot = snapshotFromEmployee(existing);

  if (data.payGroupId) {
    const owned = await prisma.payGroup.findFirst({
      where: { id: data.payGroupId, companyId },
      select: { id: true },
    });
    if (!owned) return jsonError("Invalid pay group.");
  }

  const payTypeChanging = data.payType !== undefined;
  const compensationTouching =
    payTypeChanging ||
    data.hourlyRate !== undefined ||
    data.salaryAmount !== undefined ||
    data.commissionRate !== undefined ||
    data.pieceRate !== undefined ||
    data.perMileRate !== undefined ||
    data.defaultRegularHours !== undefined ||
    data.overtimeMultiplier !== undefined ||
    data.basePayAmount !== undefined;

  const normalizedCompensation = compensationTouching
    ? normalizeCompensationForPayType({
        payType: data.payType ?? existing.payType,
        hourlyRate:
          data.hourlyRate !== undefined
            ? data.hourlyRate
            : payTypeChanging
              ? null
              : existing.hourlyRate
                ? Number(existing.hourlyRate)
                : null,
        salaryAmount:
          data.salaryAmount !== undefined
            ? data.salaryAmount
            : payTypeChanging
              ? null
              : existing.salaryAmount
                ? Number(existing.salaryAmount)
                : null,
        commissionRate:
          data.commissionRate !== undefined
            ? data.commissionRate
            : payTypeChanging
              ? null
              : existing.commissionRate
                ? Number(existing.commissionRate)
                : null,
        commissionDescription:
          data.commissionDescription !== undefined
            ? data.commissionDescription
            : payTypeChanging
              ? null
              : existing.commissionDescription,
        pieceRate:
          data.pieceRate !== undefined
            ? data.pieceRate
            : payTypeChanging
              ? null
              : existing.pieceRate
                ? Number(existing.pieceRate)
                : null,
        pieceUnitLabel:
          data.pieceUnitLabel !== undefined
            ? data.pieceUnitLabel
            : payTypeChanging
              ? null
              : existing.pieceUnitLabel,
        perMileRate:
          data.perMileRate !== undefined
            ? data.perMileRate
            : payTypeChanging
              ? null
              : existing.perMileRate
                ? Number(existing.perMileRate)
                : null,
        defaultRegularHours:
          data.defaultRegularHours !== undefined
            ? data.defaultRegularHours
            : payTypeChanging
              ? null
              : existing.defaultRegularHours
                ? Number(existing.defaultRegularHours)
                : null,
        overtimeMultiplier:
          data.overtimeMultiplier !== undefined
            ? data.overtimeMultiplier
            : payTypeChanging
              ? null
              : existing.overtimeMultiplier
                ? Number(existing.overtimeMultiplier)
                : null,
        overtimeEligible:
          data.overtimeEligible !== undefined
            ? data.overtimeEligible
            : payTypeChanging
              ? false
              : existing.overtimeEligible,
        basePayAmount:
          data.basePayAmount !== undefined
            ? data.basePayAmount
            : payTypeChanging
              ? null
              : existing.basePayAmount
                ? Number(existing.basePayAmount)
                : null,
      })
    : null;

  await prisma.employee.update({
    where: { id },
    data: {
      firstName: data.firstName,
      lastName: data.lastName,
      preferredName: data.preferredName,
      email: data.email,
      phone: data.phone,
      addressLine1: data.addressLine1,
      addressLine2: data.addressLine2,
      city: data.city,
      provinceCode: data.provinceCode,
      postalCode: data.postalCode,
      positionTitle: data.positionTitle,
      employmentType: data.employmentType,
      ...(normalizedCompensation
        ? {
            payType: normalizedCompensation.payType,
            hourlyRate: normalizedCompensation.hourlyRate,
            salaryAmount: normalizedCompensation.salaryAmount,
            commissionRate: normalizedCompensation.commissionRate,
            commissionDescription: normalizedCompensation.commissionDescription,
            pieceRate: normalizedCompensation.pieceRate,
            pieceUnitLabel: normalizedCompensation.pieceUnitLabel,
            perMileRate: normalizedCompensation.perMileRate,
            defaultRegularHours: normalizedCompensation.defaultRegularHours,
            overtimeMultiplier: normalizedCompensation.overtimeMultiplier,
            overtimeEligible: normalizedCompensation.overtimeEligible ?? undefined,
            basePayAmount: normalizedCompensation.basePayAmount,
          }
        : {
            payType: data.payType,
            hourlyRate: data.hourlyRate,
            salaryAmount: data.salaryAmount,
            commissionRate: data.commissionRate,
            pieceRate: data.pieceRate,
          }),
      hireDate: data.hireDate ? new Date(data.hireDate) : undefined,
      terminationDate: data.terminationDate ? new Date(data.terminationDate) : undefined,
      emergencyContactName: data.emergencyContactName,
      emergencyContactPhone: data.emergencyContactPhone,
      emergencyContactRelation: data.emergencyContactRelation,
      vacationPercent: data.vacationPercent,
      vacationPayMethod: data.vacationPayMethod,
      status: data.status,
      ...(data.payGroupId !== undefined
        ? data.payGroupId
          ? { payGroup: { connect: { id: data.payGroupId } } }
          : { payGroup: { disconnect: true } }
        : {}),
    },
  });

  if (data.banking) {
    const accountNumber = data.banking.accountNumber?.replace(/\s/g, "") ?? null;
    await prisma.employeeBanking.upsert({
      where: { employeeId: id },
      update: {
        institutionNumber: data.banking.institutionNumber,
        transitNumber: data.banking.transitNumber,
        ...(accountNumber
          ? {
              accountNumberMasked: maskAccount(accountNumber),
              accountCiphertext: encryptBankAccount(accountNumber).accountCiphertext,
            }
          : {}),
      },
      create: {
        employeeId: id,
        institutionNumber: data.banking.institutionNumber,
        transitNumber: data.banking.transitNumber,
        accountNumberMasked: accountNumber ? maskAccount(accountNumber) : null,
        accountCiphertext: accountNumber ? encryptBankAccount(accountNumber).accountCiphertext : null,
      },
    });
  }

  if (data.taxProfile) {
    const sin = data.taxProfile.sin?.replace(/\s/g, "") ?? null;
    await prisma.employeeTaxProfile.upsert({
      where: { employeeId: id },
      update: {
        federalTD1ClaimCents: data.taxProfile.federalTD1ClaimCents,
        provincialTD1ClaimCents: data.taxProfile.provincialTD1ClaimCents,
        taxProvinceCode: data.taxProfile.taxProvinceCode,
        taxYear: data.taxProfile.taxYear,
        ...(sin ? { sinMasked: maskSin(sin.slice(-3)) } : {}),
      },
      create: {
        employeeId: id,
        federalTD1ClaimCents: data.taxProfile.federalTD1ClaimCents,
        provincialTD1ClaimCents: data.taxProfile.provincialTD1ClaimCents,
        taxProvinceCode: data.taxProfile.taxProvinceCode,
        taxYear: data.taxProfile.taxYear ?? new Date().getFullYear(),
        sinMasked: sin ? maskSin(sin.slice(-3)) : null,
      },
    });
  }

  const updated = await prisma.employee.findFirst({
    where: { id },
    include: {
      employments: { orderBy: { effectiveFrom: "desc" } },
      banking: true,
      taxProfile: true,
      documents: { orderBy: { uploadedAt: "desc" } },
      notes: { orderBy: { createdAt: "desc" } },
      vacationBalances: { orderBy: { calendarYear: "desc" } },
    },
  });

  await recordEmployeeFieldChanges({
    companyId,
    employeeId: id,
    actorUserId: ctx!.user.id,
    before: beforeSnapshot,
    after: snapshotFromEmployee(updated!),
  });

  await recordActivity({
    summary: `Employee updated: ${updated!.firstName} ${updated!.lastName}`,
    action: "employee.updated",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId,
    entityType: "Employee",
    entityId: id,
    ...requestMeta(request),
  });

  if (
    data.status === EmployeeStatus.ACTIVE &&
    previousStatus !== EmployeeStatus.ACTIVE &&
    !updated?.banking?.accountCiphertext
  ) {
    await recordActivity({
      summary: `Employee activated without banking: ${updated!.firstName} ${updated!.lastName}`,
      action: "employee.missing_banking",
      actorUserId: ctx!.user.id,
      organizationId: ctx!.organization?.id,
      companyId,
      entityType: "Employee",
      entityId: id,
      notifyUserId: ctx!.user.id,
      notificationKind: "MISSING_BANKING",
      notificationTitle: "Missing banking on activation",
      notificationBody: `${updated!.firstName} ${updated!.lastName} was activated without banking details.`,
      notificationHref: `/employees/${id}`,
      ...requestMeta(request),
    });
  }

  return jsonOk({ employee: serializeEmployeeDetail(updated!) });
}
