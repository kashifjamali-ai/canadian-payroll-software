import { CompanyRole, OrgRole, OrganizationType } from "@prisma/client";

/**
 * Domain role labels (API / docs). DB enums remain OrgRole / CompanyRole.
 * See docs/rbac-domain-roles.md
 */
export type DomainOrgRole =
  | "ORGANIZATION_OWNER"
  | "ORGANIZATION_ADMIN"
  | "ACCOUNTANT"
  | "ACCOUNTANT_STAFF"
  | "ORG_READ_ONLY";

export type DomainCompanyRole =
  | "COMPANY_ADMIN"
  | "PAYROLL_PREPARER"
  | "PAYROLL_APPROVER"
  | "VIEW_ONLY"
  | "EMPLOYEE_SELF_SERVICE";

export type Permission =
  | "org.settings.manage"
  | "org.members.manage"
  | "org.clients.manage"
  | "org.clients.view"
  | "org.invite"
  | "org.audit.view"
  | "company.settings.manage"
  | "company.users.manage"
  | "company.invite"
  | "company.view"
  | "company.audit.view"
  | "employee.view"
  | "employee.manage"
  | "employee.sin.reveal"
  | "employee.bank.reveal"
  | "payroll.view"
  | "payroll.enter"
  | "payroll.approve"
  | "payroll.period.edit"
  | "contractor.view"
  | "contractor.manage"
  | "reports.custom"
  | "ess.access";

const ORG_ADMIN: Permission[] = [
  "org.settings.manage",
  "org.members.manage",
  "org.clients.manage",
  "org.clients.view",
  "org.invite",
  "org.audit.view",
  "company.settings.manage",
  "company.users.manage",
  "company.invite",
  "company.view",
  "company.audit.view",
  "employee.view",
  "employee.manage",
  "employee.sin.reveal",
  "employee.bank.reveal",
  "payroll.view",
  "payroll.enter",
  "payroll.approve",
  "payroll.period.edit",
  "contractor.view",
  "contractor.manage",
  "reports.custom",
];

const ORG_STAFF: Permission[] = [
  "org.clients.view",
  "org.clients.manage",
  "org.invite",
  "company.view",
  "company.settings.manage",
  "company.users.manage",
  "company.invite",
  "company.audit.view",
  "employee.view",
  "employee.manage",
  "employee.sin.reveal",
  "employee.bank.reveal",
  "payroll.view",
  "payroll.enter",
  "payroll.approve",
  "payroll.period.edit",
  "contractor.view",
  "contractor.manage",
  "reports.custom",
];

const ORG_READ_ONLY: Permission[] = [
  "org.clients.view",
  "company.view",
  "company.audit.view",
  "org.audit.view",
  "employee.view",
  "payroll.view",
  "contractor.view",
];

const COMPANY_ADMIN: Permission[] = [
  "company.settings.manage",
  "company.users.manage",
  "company.invite",
  "company.view",
  "company.audit.view",
  "employee.view",
  "employee.manage",
  "employee.sin.reveal",
  "employee.bank.reveal",
  "payroll.view",
  "payroll.enter",
  "payroll.approve",
  "payroll.period.edit",
  "contractor.view",
  "contractor.manage",
  "reports.custom",
];

const PAYROLL_PREPARER: Permission[] = [
  "company.view",
  "company.audit.view",
  "employee.view",
  "employee.manage",
  "payroll.view",
  "payroll.enter",
  "payroll.period.edit",
  "contractor.view",
  "contractor.manage",
];

const PAYROLL_APPROVER: Permission[] = [
  "company.view",
  "company.audit.view",
  "employee.view",
  "payroll.view",
  "payroll.enter",
  "payroll.approve",
  "payroll.period.edit",
  "contractor.view",
  "reports.custom",
];

const COMPANY_VIEWER: Permission[] = [
  "company.view",
  "employee.view",
  "payroll.view",
  "contractor.view",
];

export function normalizeOrgRole(role: OrgRole): OrgRole {
  if (role === OrgRole.ORG_MEMBER) return OrgRole.ORG_STAFF;
  return role;
}

/** Map DB OrgRole → domain label (firm vs employer). */
export function toDomainOrgRole(
  role: OrgRole,
  orgType?: OrganizationType | null,
  isOwner = false,
): DomainOrgRole {
  const normalized = normalizeOrgRole(role);
  if (isOwner && normalized === OrgRole.ORG_ADMIN) return "ORGANIZATION_OWNER";
  if (normalized === OrgRole.ORG_ADMIN) return "ORGANIZATION_ADMIN";
  if (normalized === OrgRole.ORG_READ_ONLY) return "ORG_READ_ONLY";
  if (orgType === OrganizationType.ACCOUNTING_FIRM) {
    return normalized === OrgRole.ORG_STAFF ? "ACCOUNTANT_STAFF" : "ACCOUNTANT";
  }
  return "ACCOUNTANT_STAFF";
}

export function toDomainCompanyRole(role: CompanyRole): DomainCompanyRole {
  if (role === CompanyRole.COMPANY_ADMIN) return "COMPANY_ADMIN";
  if (role === CompanyRole.PAYROLL_PREPARER) return "PAYROLL_PREPARER";
  if (role === CompanyRole.EMPLOYER_APPROVER) return "PAYROLL_APPROVER";
  if (role === CompanyRole.COMPANY_VIEWER) return "VIEW_ONLY";
  return "VIEW_ONLY";
}

export function orgPermissions(role: OrgRole): Set<Permission> {
  const normalized = normalizeOrgRole(role);
  if (normalized === OrgRole.ORG_ADMIN) return new Set(ORG_ADMIN);
  if (normalized === OrgRole.ORG_STAFF) return new Set(ORG_STAFF);
  if (normalized === OrgRole.ORG_READ_ONLY) return new Set(ORG_READ_ONLY);
  return new Set();
}

export function companyPermissions(role: CompanyRole): Set<Permission> {
  if (role === CompanyRole.COMPANY_ADMIN) return new Set(COMPANY_ADMIN);
  if (role === CompanyRole.PAYROLL_PREPARER) return new Set(PAYROLL_PREPARER);
  if (role === CompanyRole.EMPLOYER_APPROVER) return new Set(PAYROLL_APPROVER);
  return new Set(COMPANY_VIEWER);
}

export function hasOrgPermission(role: OrgRole, permission: Permission) {
  return orgPermissions(role).has(permission);
}

export function hasCompanyPermission(role: CompanyRole, permission: Permission) {
  return companyPermissions(role).has(permission);
}

export function hasAnyPermission(
  orgRole: OrgRole | null | undefined,
  companyRole: CompanyRole | null | undefined,
  permission: Permission,
) {
  if (orgRole && hasOrgPermission(orgRole, permission)) return true;
  if (companyRole && hasCompanyPermission(companyRole, permission)) return true;
  return false;
}
