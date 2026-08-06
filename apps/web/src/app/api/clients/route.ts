import { CompanyRole, CompanyStatus, OrganizationType } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { absoluteUrl } from "@/lib/auth/app-url";
import { isSupportedCompanyProvince } from "@/lib/auth/constants";
import { generateToken, sha256 } from "@/lib/auth/crypto";
import { normalizeEmail } from "@/lib/auth/password";
import { requestMeta } from "@/lib/auth/session";
import { sendDevEmail } from "@/lib/email/dev-email";
import {
  craValidationErrorMessage,
  validateCompanyCraFields,
} from "@/lib/company/cra-validation";
import {
  isPaymentMethod,
  isPayrollFrequency,
  isRemittanceFrequency,
} from "@/lib/payroll-options";
import { prisma } from "@/lib/prisma";

const payrollFoundationSchema = z.object({
  payrollFrequency: z.string().trim().max(80).optional(),
  defaultPaymentMethod: z.string().trim().max(80).optional(),
  remittanceFrequency: z.string().trim().max(80).optional(),
});

const createSchema = z.object({
  legalName: z.string().trim().min(2).max(200),
  operatingName: z.string().trim().max(200).optional(),
  provinceCode: z.string().trim().length(2),
  businessNumber: z.string().trim().max(50).optional(),
  craPayrollAccount: z.string().trim().max(50).optional(),
  gstHstNumber: z.string().trim().max(50).optional(),
  wcbNumber: z.string().trim().max(50).optional(),
  addressLine1: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(20).optional(),
  mainPhone: z.string().trim().max(40).optional(),
  generalEmail: z.string().trim().email().max(200).optional(),
  payrollContactName: z.string().trim().max(120).optional(),
  payrollContactEmail: z.string().trim().email().max(200).optional(),
  payrollContactPhone: z.string().trim().max(40).optional(),
  payrollFrequency: z.string().trim().max(80).optional(),
  paymentMethod: z.string().trim().max(80).optional(),
  remittanceFrequency: z.string().trim().max(80).optional(),
  payrollFoundation: payrollFoundationSchema.optional(),
  inviteEmail: z.string().trim().email().max(200).optional(),
  inviteRole: z.nativeEnum(CompanyRole).optional(),
});

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.organization) {
    return jsonError("No active organization.", 404);
  }
  if (ctx!.mode !== OrganizationType.ACCOUNTING_FIRM) {
    return jsonError("Clients are only available for accounting firms.", 403);
  }

  const permError = requirePermission(ctx!, "org.clients.view");
  if (permError) return permError;

  // Canonical authorization source — same set as company selector.
  const { listAuthorizedCompanies } = await import("@/lib/tenant/authorized-companies");
  const authorized = await listAuthorizedCompanies({
    userId: ctx!.user.id,
    organizationId: ctx!.organization.id,
    orgType: OrganizationType.ACCOUNTING_FIRM,
  });

  const companies = await prisma.company.findMany({
    where: { id: { in: authorized.map((c) => c.id) } },
    include: {
      tags: { include: { tag: true } },
      notes: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { legalName: "asc" },
  });

  const byId = new Map(authorized.map((c) => [c.id, c]));

  return jsonOk({
    clients: companies.map((c) => {
      const auth = byId.get(c.id);
      return {
        id: c.id,
        legalName: c.legalName,
        operatingName: c.operatingName,
        provinceCode: c.provinceCode,
        clientStatus: c.clientStatus,
        status: c.status,
        role: auth?.role ?? null,
        needsSetup: auth?.needsSetup ?? false,
        continueSetup: Boolean(auth?.needsSetup),
        tags: c.tags.map((t) => t.tag.name),
        latestNote: c.notes[0]?.body ?? null,
        createdAt: c.createdAt.toISOString(),
      };
    }),
  });
}

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.organization || ctx!.mode !== OrganizationType.ACCOUNTING_FIRM) {
    return jsonError("Clients are only available for accounting firms.", 403);
  }

  const permError = requirePermission(ctx!, "org.clients.manage");
  if (permError) return permError;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid client details.");
  }

  if (parsed.data.provinceCode.toUpperCase() === "QC") {
    return jsonError("Quebec is not supported in this release.");
  }
  if (!isSupportedCompanyProvince(parsed.data.provinceCode.toUpperCase())) {
    return jsonError("Select a valid Canadian province or territory (excluding Quebec).");
  }

  const meta = requestMeta(request);
  const provinceCode = parsed.data.provinceCode.toUpperCase();

  const craCheck = validateCompanyCraFields({
    businessNumber: parsed.data.businessNumber,
    craPayrollAccount: parsed.data.craPayrollAccount,
    gstHstNumber: parsed.data.gstHstNumber,
  });
  if (!craCheck.ok) {
    return jsonError(craValidationErrorMessage(craCheck.errors));
  }

  const payrollFrequency =
    parsed.data.payrollFoundation?.payrollFrequency ??
    parsed.data.payrollFrequency;
  const defaultPaymentMethod =
    parsed.data.payrollFoundation?.defaultPaymentMethod ?? parsed.data.paymentMethod;
  const remittanceFrequency =
    parsed.data.payrollFoundation?.remittanceFrequency ?? parsed.data.remittanceFrequency;

  if (payrollFrequency && !isPayrollFrequency(payrollFrequency)) {
    return jsonError("Invalid payroll frequency.");
  }
  if (defaultPaymentMethod && !isPaymentMethod(defaultPaymentMethod)) {
    return jsonError("Invalid payment method.");
  }
  if (remittanceFrequency && !isRemittanceFrequency(remittanceFrequency)) {
    return jsonError("Invalid remittance frequency.");
  }

  const company = await prisma.company.create({
    data: {
      organizationId: ctx!.organization.id,
      legalName: parsed.data.legalName.trim(),
      operatingName: parsed.data.operatingName?.trim() || null,
      provinceCode,
      businessNumber: craCheck.normalized.businessNumber,
      craPayrollAccount: craCheck.normalized.craPayrollAccount,
      gstHstNumber: craCheck.normalized.gstHstNumber,
      wcbNumber: parsed.data.wcbNumber?.trim() || null,
      addressLine1: parsed.data.addressLine1?.trim() || null,
      city: parsed.data.city?.trim() || null,
      postalCode: parsed.data.postalCode?.trim() || null,
      mainPhone: parsed.data.mainPhone?.trim() || null,
      generalEmail: parsed.data.generalEmail?.trim() || null,
      payrollContactName: parsed.data.payrollContactName?.trim() || null,
      payrollContactEmail: parsed.data.payrollContactEmail?.trim() || null,
      payrollContactPhone: parsed.data.payrollContactPhone?.trim() || null,
      clientStatus: CompanyStatus.PROSPECT,
      status: CompanyStatus.ACTIVE,
      createdByUserId: ctx!.user.id,
      memberships: {
        create: {
          userId: ctx!.user.id,
          role: CompanyRole.COMPANY_ADMIN,
        },
      },
      ...(payrollFrequency || defaultPaymentMethod || remittanceFrequency
        ? {
            payrollFoundation: {
              create: {
                payrollFrequency: payrollFrequency || null,
                defaultPaymentMethod: defaultPaymentMethod || null,
                remittanceFrequency: remittanceFrequency || null,
              },
            },
          }
        : {}),
    },
  });

  await recordActivity({
    summary: `Client added: ${company.legalName}`,
    action: "client.created",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization.id,
    companyId: company.id,
    entityType: "Company",
    entityId: company.id,
    ...meta,
  });

  if (parsed.data.inviteEmail) {
    const email = normalizeEmail(parsed.data.inviteEmail);
    const rawToken = generateToken(32);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await prisma.invitation.create({
      data: {
        email,
        emailNormalized: email,
        target: "COMPANY",
        companyId: company.id,
        companyRole: parsed.data.inviteRole || CompanyRole.COMPANY_ADMIN,
        tokenHash: sha256(rawToken),
        expiresAt,
        invitedByUserId: ctx!.user.id,
      },
    });
    const locale = ctx!.user.preferredLocale;
    const actionUrl = absoluteUrl(
      `/${locale}/invitations/accept?token=${encodeURIComponent(rawToken)}`,
    );
    await sendDevEmail({
      to: email,
      subject: `Invitation to ${company.legalName} on WageHub`,
      text: `You have been invited to join ${company.legalName}.`,
      actionUrl,
    });
  }

  return jsonOk({
    ok: true,
    client: {
      id: company.id,
      legalName: company.legalName,
      provinceCode: company.provinceCode,
    },
  });
}
