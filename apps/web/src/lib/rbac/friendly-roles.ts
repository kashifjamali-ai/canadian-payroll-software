import { CompanyRole, OrgRole } from "@prisma/client";

/** Product-facing org roles for accounting firms (never show raw enums). */
export function friendlyOrgRole(role: OrgRole | string | null | undefined): string {
  switch (role) {
    case OrgRole.ORG_ADMIN:
    case "ORG_ADMIN":
      return "Accountant Administrator";
    case OrgRole.ORG_STAFF:
    case OrgRole.ORG_MEMBER:
    case "ORG_STAFF":
    case "ORG_MEMBER":
      return "Payroll Administrator";
    case OrgRole.ORG_READ_ONLY:
    case "ORG_READ_ONLY":
      return "Reports-Only User";
    default:
      return "Team member";
  }
}

export function friendlyCompanyRole(role: CompanyRole | string | null | undefined): string {
  switch (role) {
    case CompanyRole.COMPANY_ADMIN:
    case "COMPANY_ADMIN":
      return "Company Administrator";
    case CompanyRole.PAYROLL_PREPARER:
    case "PAYROLL_PREPARER":
      return "Payroll Preparer";
    case CompanyRole.EMPLOYER_APPROVER:
    case "EMPLOYER_APPROVER":
      return "Payroll Approver";
    case CompanyRole.COMPANY_VIEWER:
    case "COMPANY_VIEWER":
      return "View Only";
    default:
      return "Company access";
  }
}

/** UI invite role keys → DB OrgRole for firm invites. */
export const FIRM_INVITE_ROLE_OPTIONS = [
  { value: OrgRole.ORG_ADMIN, key: "accountantAdmin" as const },
  { value: OrgRole.ORG_STAFF, key: "payrollAdmin" as const },
  { value: OrgRole.ORG_READ_ONLY, key: "reportsOnly" as const },
] as const;

/** UI invite role keys → DB CompanyRole for company / accountant access invites. */
export const COMPANY_INVITE_ROLE_OPTIONS = [
  { value: CompanyRole.COMPANY_ADMIN, key: "companyAdmin" as const },
  { value: CompanyRole.PAYROLL_PREPARER, key: "payrollPreparer" as const },
  { value: CompanyRole.EMPLOYER_APPROVER, key: "payrollApprover" as const },
  { value: CompanyRole.COMPANY_VIEWER, key: "viewOnly" as const },
] as const;

/** Roles typically granted to external accountants and bookkeepers. */
export const ACCOUNTANT_ACCESS_ROLE_OPTIONS = COMPANY_INVITE_ROLE_OPTIONS.filter(
  (opt) => opt.value !== CompanyRole.COMPANY_ADMIN,
);

/**
 * Unified Users & access invite choices.
 * Accountant/bookkeeper keeps ACCOUNTANT_ACCESS purpose while mapping to a company role.
 */
export const UNIFIED_COMPANY_INVITE_OPTIONS = [
  ...COMPANY_INVITE_ROLE_OPTIONS.map((opt) => ({
    id: opt.value as string,
    value: opt.value,
    key: opt.key,
    purpose: "EMPLOYER_USER" as const,
  })),
  {
    id: "ACCOUNTANT_BOOKKEEPER",
    value: CompanyRole.PAYROLL_PREPARER,
    key: "accountantBookkeeper" as const,
    purpose: "ACCOUNTANT_ACCESS" as const,
  },
] as const;
