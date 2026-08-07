import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { maskIdentifier } from "@/lib/mask";
import {
  craValidationErrorMessage,
  validateCompanyCraFields,
} from "@/lib/company/cra-validation";
import {
  isPaymentMethod,
  isPayrollFrequency,
  isRemittanceFrequency,
  isRemitterType,
} from "@/lib/payroll-options";
import { prisma } from "@/lib/prisma";

const payrollFoundationSchema = z
  .object({
    payrollFrequency: z.string().trim().max(80).optional().nullable(),
    defaultPaymentMethod: z.string().trim().max(80).optional().nullable(),
    remittanceFrequency: z.string().trim().max(80).optional().nullable(),
    defaultVacationTreatment: z.string().trim().max(80).optional().nullable(),
    defaultHolidayJurisdiction: z.string().trim().max(80).optional().nullable(),
    overtimePolicyPlaceholder: z.string().trim().max(200).optional().nullable(),
    cppEnabled: z.boolean().optional(),
    cpp2Enabled: z.boolean().optional(),
    cppAgeExemption: z.boolean().optional(),
    eiEnabled: z.boolean().optional(),
    eiRateCategory: z.string().trim().max(40).optional().nullable(),
    eiOwnerFamilyExemption: z.boolean().optional(),
    remitterType: z.string().trim().max(40).optional().nullable(),
    autoRunEnabled: z.boolean().optional(),
    autoRunDaysBefore: z.number().int().min(1).max(14).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.payrollFrequency && !isPayrollFrequency(data.payrollFrequency)) {
      ctx.addIssue({ code: "custom", message: "Invalid payroll frequency.", path: ["payrollFrequency"] });
    }
    if (data.defaultPaymentMethod && !isPaymentMethod(data.defaultPaymentMethod)) {
      ctx.addIssue({ code: "custom", message: "Invalid payment method.", path: ["defaultPaymentMethod"] });
    }
    if (data.remittanceFrequency && !isRemittanceFrequency(data.remittanceFrequency)) {
      ctx.addIssue({ code: "custom", message: "Invalid remittance frequency.", path: ["remittanceFrequency"] });
    }
    if (data.remitterType && !isRemitterType(data.remitterType)) {
      ctx.addIssue({ code: "custom", message: "Invalid remitter type.", path: ["remitterType"] });
    }
    if (
      data.eiRateCategory &&
      data.eiRateCategory !== "STANDARD" &&
      data.eiRateCategory !== "REDUCED"
    ) {
      ctx.addIssue({ code: "custom", message: "Invalid EI rate category.", path: ["eiRateCategory"] });
    }
  });

const payCodeDefSchema = z.object({
  code: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1).max(120),
  kind: z.enum(["INCOME", "DEDUCTION", "BENEFIT"]),
  system: z.boolean().optional(),
  archived: z.boolean().optional(),
  cppApplicable: z.boolean().optional(),
  eiApplicable: z.boolean().optional(),
});

const payCodeCatalogSchema = z.object({
  income: z.array(payCodeDefSchema).max(100),
  deduction: z.array(payCodeDefSchema).max(100),
  benefit: z.array(payCodeDefSchema).max(100),
});

const patchSchema = z.object({
  legalName: z.string().trim().min(2).max(200).optional(),
  operatingName: z.string().trim().max(200).optional().nullable(),
  businessNumber: z.string().trim().max(50).optional().nullable(),
  craPayrollAccount: z.string().trim().max(50).optional().nullable(),
  gstHstNumber: z.string().trim().max(50).optional().nullable(),
  wcbNumber: z.string().trim().max(50).optional().nullable(),
  corporationNumber: z.string().trim().max(50).optional().nullable(),
  businessType: z.string().trim().max(100).optional().nullable(),
  industry: z.string().trim().max(100).optional().nullable(),
  addressLine1: z.string().trim().max(200).optional().nullable(),
  addressLine2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  postalCode: z.string().trim().max(20).optional().nullable(),
  mainPhone: z.string().trim().max(40).optional().nullable(),
  generalEmail: z.string().trim().email().max(200).optional().nullable(),
  website: z.string().trim().max(200).optional().nullable(),
  payrollContactName: z.string().trim().max(120).optional().nullable(),
  payrollContactEmail: z.string().trim().email().max(200).optional().nullable(),
  payrollContactPhone: z.string().trim().max(40).optional().nullable(),
  payrollFoundation: payrollFoundationSchema.optional(),
  payCodeCatalog: payCodeCatalogSchema.optional().nullable(),
  logoPath: z.string().trim().max(500_000).optional().nullable(),
  brandColor: z.string().trim().max(20).optional().nullable(),
  emailSignature: z.string().trim().max(2000).optional().nullable(),
  pdfBrandingEnabled: z.boolean().optional(),
});

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) {
    return jsonError("No active company.", 404);
  }

  const company = await prisma.company.findUnique({
    where: { id: ctx!.activeCompany.id },
    include: { payrollFoundation: true },
  });
  if (!company) {
    return jsonError("Company not found.", 404);
  }

  return jsonOk({
    company: {
      id: company.id,
      legalName: company.legalName,
      operatingName: company.operatingName,
      provinceCode: company.provinceCode,
      businessNumber: company.businessNumber,
      craPayrollAccount: company.craPayrollAccount,
      craPayrollAccountMasked: maskIdentifier(company.craPayrollAccount),
      gstHstNumber: (company as { gstHstNumber?: string | null }).gstHstNumber ?? null,
      wcbNumber: (company as { wcbNumber?: string | null }).wcbNumber ?? null,
      corporationNumber: company.corporationNumber,
      corporationNumberMasked: maskIdentifier(company.corporationNumber),
      businessType: company.businessType,
      industry: company.industry,
      addressLine1: company.addressLine1,
      addressLine2: company.addressLine2,
      city: company.city,
      postalCode: company.postalCode,
      mainPhone: company.mainPhone,
      generalEmail: company.generalEmail,
      website: company.website,
      payrollContactName: company.payrollContactName,
      payrollContactEmail: company.payrollContactEmail,
      payrollContactPhone: company.payrollContactPhone,
      setupStep: company.setupStep,
      payrollFoundation: company.payrollFoundation,
      logoPath: company.logoPath,
      brandColor: company.brandColor,
      emailSignature: company.emailSignature,
      pdfBrandingEnabled: company.pdfBrandingEnabled,
      payCodeCatalog: (company as { payCodeCatalog?: unknown }).payCodeCatalog ?? null,
    },
  });
}

export async function PATCH(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) {
    return jsonError("No active company.", 404);
  }

  const permError = requirePermission(ctx!, "company.settings.manage");
  if (permError) return permError;

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid company settings.");
  }

  const { payrollFoundation, payCodeCatalog, ...companyFields } = parsed.data;

  const craCheck = validateCompanyCraFields({
    businessNumber: companyFields.businessNumber,
    craPayrollAccount: companyFields.craPayrollAccount,
    gstHstNumber: companyFields.gstHstNumber,
  });
  if (!craCheck.ok) {
    return jsonError(craValidationErrorMessage(craCheck.errors));
  }

  const company = await prisma.company.update({
    where: { id: ctx!.activeCompany.id },
    data: {
      ...companyFields,
      businessNumber: craCheck.normalized.businessNumber ?? companyFields.businessNumber,
      craPayrollAccount: craCheck.normalized.craPayrollAccount ?? companyFields.craPayrollAccount,
      gstHstNumber: craCheck.normalized.gstHstNumber ?? companyFields.gstHstNumber,
      ...(payCodeCatalog === null
        ? { payCodeCatalog: Prisma.DbNull }
        : payCodeCatalog !== undefined
          ? { payCodeCatalog }
          : {}),
    },
  });

  if (payrollFoundation) {
    const foundationData = {
      ...payrollFoundation,
      autoRunDaysBefore:
        payrollFoundation.autoRunDaysBefore === null
          ? undefined
          : payrollFoundation.autoRunDaysBefore,
    };
    await prisma.companyPayrollFoundation.upsert({
      where: { companyId: company.id },
      update: foundationData,
      create: { companyId: company.id, ...foundationData },
    });
  }

  const meta = requestMeta(request);
  await recordActivity({
    summary: payCodeCatalog
      ? "Item library updated (incl. CPP/EI applicability)"
      : "Company settings updated",
    action: payCodeCatalog ? "pay_item.catalog_updated" : "company.updated",
    actorUserId: ctx!.user.id,
    organizationId: company.organizationId,
    companyId: company.id,
    entityType: "Company",
    entityId: company.id,
    ...meta,
  });
  if (payCodeCatalog) {
    await recordActivity({
      summary: "CPP/EI item applicability saved",
      action: "pay_item.cpp_ei_updated",
      actorUserId: ctx!.user.id,
      organizationId: company.organizationId,
      companyId: company.id,
      entityType: "PayCodeCatalog",
      entityId: company.id,
      ...meta,
    });
  }

  return jsonOk({ ok: true });
}
