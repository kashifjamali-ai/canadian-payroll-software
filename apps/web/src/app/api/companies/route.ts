import { CompanyRole, OrgRole } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { writeAuditLog } from "@/lib/audit";
import { isSupportedCompanyProvince } from "@/lib/auth/constants";
import { getSessionFromCookies, requestMeta } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api";
import { recordActivity } from "@/lib/activity";
import {
  craValidationErrorMessage,
  validateCompanyCraFields,
} from "@/lib/company/cra-validation";
import { prisma } from "@/lib/prisma";

const payrollFoundationSchema = z.object({
  payrollFrequency: z.string().trim().max(80).optional(),
  defaultPaymentMethod: z.string().trim().max(80).optional(),
  remittanceFrequency: z.string().trim().max(80).optional(),
  defaultVacationTreatment: z.string().trim().max(80).optional(),
  defaultHolidayJurisdiction: z.string().trim().max(80).optional(),
  overtimePolicyPlaceholder: z.string().trim().max(200).optional(),
  remitterType: z.string().trim().max(40).optional(),
  cppEnabled: z.boolean().optional(),
  cpp2Enabled: z.boolean().optional(),
  cppAgeExemption: z.boolean().optional(),
  eiEnabled: z.boolean().optional(),
  eiRateCategory: z.string().trim().max(40).optional(),
  eiOwnerFamilyExemption: z.boolean().optional(),
  autoRunEnabled: z.boolean().optional(),
  autoRunDaysBefore: z.number().int().min(1).max(14).optional(),
});

const createSchema = z.object({
  legalName: z.string().trim().min(2).max(200),
  operatingName: z.string().trim().max(200).optional(),
  provinceCode: z.string().trim().length(2),
  organizationName: z.string().trim().min(2).max(200).optional(),
  businessNumber: z.string().trim().max(50).optional(),
  craPayrollAccount: z.string().trim().max(50).optional(),
  corporationNumber: z.string().trim().max(50).optional(),
  businessType: z.string().trim().max(100).optional(),
  industry: z.string().trim().max(100).optional(),
  addressLine1: z.string().trim().max(200).optional(),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(20).optional(),
  mainPhone: z.string().trim().max(40).optional(),
  generalEmail: z.string().trim().email().max(200).optional(),
  website: z.string().trim().max(200).optional(),
  payrollContactName: z.string().trim().max(120).optional(),
  payrollContactEmail: z.string().trim().email().max(200).optional(),
  payrollContactPhone: z.string().trim().max(40).optional(),
  setupStep: z.number().int().min(0).max(6).optional(),
  payrollFoundation: payrollFoundationSchema.optional(),
});

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return jsonError("Unauthorized", 401);
  }

  const orgId = session.user.activeOrganizationId;
  const org = orgId
    ? await prisma.organization.findUnique({ where: { id: orgId } })
    : null;

  if (org) {
    const { listAuthorizedCompanies } = await import("@/lib/tenant/authorized-companies");
    const authorized = await listAuthorizedCompanies({
      userId: session.user.id,
      organizationId: org.id,
      orgType: org.type,
    });
    return jsonOk({
      activeCompanyId: session.user.activeCompanyId,
      companies: authorized.map((c) => ({
        id: c.id,
        legalName: c.legalName,
        operatingName: c.operatingName,
        provinceCode: c.provinceCode,
        role: c.role,
        status: c.status,
        clientStatus: c.clientStatus,
        needsSetup: c.needsSetup,
      })),
    });
  }

  const memberships = await prisma.companyMembership.findMany({
    where: { userId: session.user.id },
    include: { company: true },
    orderBy: { createdAt: "asc" },
  });

  return jsonOk({
    activeCompanyId: session.user.activeCompanyId,
    companies: memberships.map((m) => ({
      id: m.company.id,
      legalName: m.company.legalName,
      operatingName: m.company.operatingName,
      provinceCode: m.company.provinceCode,
      role: m.role,
      status: m.company.status,
      setupStep: m.company.setupStep,
    })),
  });
}

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const session = await getSessionFromCookies();
  if (!session?.user.emailVerifiedAt) {
    return jsonError("Unauthorized", 401);
  }

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid company details.");
  }

  if (parsed.data.provinceCode.toUpperCase() === "QC") {
    return jsonError("Quebec is not supported in this release.");
  }

  if (!isSupportedCompanyProvince(parsed.data.provinceCode.toUpperCase())) {
    return jsonError("Select a valid Canadian province or territory (excluding Quebec).");
  }

  const provinceCode = parsed.data.provinceCode.toUpperCase();
  const meta = requestMeta(request);
  const { payrollFoundation, organizationName, setupStep, ...companyFields } = parsed.data;

  const craCheck = validateCompanyCraFields({
    businessNumber: companyFields.businessNumber,
    craPayrollAccount: companyFields.craPayrollAccount,
  });
  if (!craCheck.ok) {
    return jsonError(craValidationErrorMessage(craCheck.errors));
  }

  const existingOrgMembership = await prisma.membership.findFirst({
    where: { userId: session.user.id },
  });

  const result = await prisma.$transaction(async (tx) => {
    let organizationId = existingOrgMembership?.organizationId;

    if (!organizationId) {
      const organization = await tx.organization.create({
        data: {
          name:
            organizationName?.trim() ||
            parsed.data.operatingName?.trim() ||
            parsed.data.legalName.trim(),
          memberships: {
            create: {
              userId: session.user.id,
              role: OrgRole.ORG_ADMIN,
            },
          },
        },
      });
      organizationId = organization.id;
      await tx.user.update({
        where: { id: session.user.id },
        data: { activeOrganizationId: organization.id },
      });
    } else {
      const membership = await tx.membership.findUnique({
        where: {
          userId_organizationId: {
            userId: session.user.id,
            organizationId,
          },
        },
      });
      if (!membership || membership.role !== OrgRole.ORG_ADMIN) {
        throw new Error("FORBIDDEN_CREATE_COMPANY");
      }
    }

    const company = await tx.company.create({
      data: {
        organizationId,
        provinceCode,
        createdByUserId: session.user.id,
        setupStep: setupStep ?? 6,
        legalName: companyFields.legalName,
        operatingName: companyFields.operatingName,
        businessNumber: craCheck.normalized.businessNumber ?? companyFields.businessNumber,
        craPayrollAccount: craCheck.normalized.craPayrollAccount ?? companyFields.craPayrollAccount,
        corporationNumber: companyFields.corporationNumber,
        businessType: companyFields.businessType,
        industry: companyFields.industry,
        addressLine1: companyFields.addressLine1,
        addressLine2: companyFields.addressLine2,
        city: companyFields.city,
        postalCode: companyFields.postalCode,
        mainPhone: companyFields.mainPhone,
        generalEmail: companyFields.generalEmail,
        website: companyFields.website,
        payrollContactName: companyFields.payrollContactName,
        payrollContactEmail: companyFields.payrollContactEmail,
        payrollContactPhone: companyFields.payrollContactPhone,
        memberships: {
          create: {
            userId: session.user.id,
            role: CompanyRole.COMPANY_ADMIN,
          },
        },
        ...(payrollFoundation
          ? { payrollFoundation: { create: payrollFoundation } }
          : {}),
      },
    });

    await tx.user.update({
      where: { id: session.user.id },
      data: { activeCompanyId: company.id },
    });

    return { organizationId, company };
  }).catch((error: Error) => {
    if (error.message === "FORBIDDEN_CREATE_COMPANY") {
      return null;
    }
    throw error;
  });

  if (!result) {
    return jsonError("You do not have permission to create a company in this organization.", 403);
  }

  await writeAuditLog({
    action: "company.created",
    actorUserId: session.user.id,
    organizationId: result.organizationId,
    companyId: result.company.id,
    entityType: "Company",
    entityId: result.company.id,
    metadata: {
      legalName: result.company.legalName,
      provinceCode: result.company.provinceCode,
    },
    ...meta,
  });

  await recordActivity({
    summary: `Company created: ${result.company.legalName}`,
    action: "company.created",
    actorUserId: session.user.id,
    organizationId: result.organizationId,
    companyId: result.company.id,
    entityType: "Company",
    entityId: result.company.id,
    ...meta,
  });

  return jsonOk({
    ok: true,
    company: {
      id: result.company.id,
      legalName: result.company.legalName,
      provinceCode: result.company.provinceCode,
      setupStep: result.company.setupStep,
    },
  });
}
