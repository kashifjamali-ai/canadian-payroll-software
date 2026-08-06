import { CompanyRole, OrganizationType, OrgRole } from "@prisma/client";
import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import {
  hasAnyPermission,
  hasCompanyPermission,
  hasOrgPermission,
  type Permission,
} from "@/lib/rbac/permissions";

export type AuthUser = NonNullable<
  Awaited<ReturnType<typeof getSessionFromCookies>>
>["user"];

export async function requireUser(locale = "en-CA") {
  const session = await getSessionFromCookies();
  if (!session) {
    redirect(`/${locale}/login`);
  }
  if (!session.user.emailVerifiedAt) {
    redirect(`/${locale}/verify-email?pending=1`);
  }
  return session;
}

export async function requireAppContext(locale = "en-CA") {
  const session = await requireUser(locale);
  const orgMembership =
    session.user.memberships.find(
      (m) => m.organizationId === session.user.activeOrganizationId,
    ) ||
    session.user.memberships[0] ||
    null;

  if (!orgMembership) {
    redirect(`/${locale}/onboarding`);
  }

  const organization = orgMembership.organization;
  const mode: OrganizationType = organization?.type || OrganizationType.EMPLOYER;

  const memberships = dedupeCompanyMemberships(
    session.user.companyMemberships.filter(
      (m) => m.company.status !== "ARCHIVED",
    ),
  );

  if (memberships.length === 0) {
    if (mode === OrganizationType.ACCOUNTING_FIRM) {
      return {
        session,
        user: session.user,
        memberships: [],
        activeMembership: null,
        activeCompany: null,
        orgMembership,
        organization,
        mode,
      };
    }
    redirect(`/${locale}/onboarding/company`);
  }

  let activeCompanyId = session.user.activeCompanyId;
  if (
    activeCompanyId &&
    !memberships.some((m) => m.companyId === activeCompanyId)
  ) {
    activeCompanyId = null;
  }
  // Employers always need an active company. Firm users may stay in portal mode (null).
  if (!activeCompanyId && mode === OrganizationType.EMPLOYER) {
    activeCompanyId = memberships[0].companyId;
  }

  const activeMembership =
    memberships.find((m) => m.companyId === activeCompanyId) ?? null;
  const activeCompany = activeMembership?.company ?? null;

  return {
    session,
    user: session.user,
    memberships,
    activeMembership,
    activeCompany,
    orgMembership,
    organization: activeCompany?.organization ?? organization,
    mode,
  };
}

export async function requireCompanyContext(locale = "en-CA") {
  const ctx = await requireAppContext(locale);
  if (!ctx.activeCompany || !ctx.activeMembership) {
    if (ctx.mode === OrganizationType.ACCOUNTING_FIRM) {
      redirect(`/${locale}/clients`);
    }
    redirect(`/${locale}/onboarding/company`);
  }
  return ctx as typeof ctx & {
    activeCompany: NonNullable<typeof ctx.activeCompany>;
    activeMembership: NonNullable<typeof ctx.activeMembership>;
  };
}

export function dedupeCompanyMemberships<
  T extends { companyId: string; company: { id: string } },
>(memberships: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const m of memberships) {
    if (seen.has(m.companyId)) continue;
    seen.add(m.companyId);
    result.push(m);
  }
  return result;
}

export function hasCompanyRole(role: CompanyRole, allowed: CompanyRole[]): boolean {
  return allowed.includes(role);
}

export async function requireCompanyRole(locale: string, allowed: CompanyRole[]) {
  const ctx = await requireCompanyContext(locale);
  if (!hasCompanyRole(ctx.activeMembership.role, allowed)) {
    redirect(`/${locale}/dashboard?forbidden=1`);
  }
  return ctx;
}

export async function requirePermission(locale: string, permission: Permission) {
  const ctx = await requireCompanyContext(locale);
  const allowed = hasAnyPermission(
    ctx.orgMembership?.role,
    ctx.activeMembership.role,
    permission,
  );
  if (!allowed) {
    redirect(`/${locale}/dashboard?forbidden=1`);
  }
  return ctx;
}

export function can(ctx: {
  orgMembership?: { role: OrgRole } | null;
  activeMembership?: { role: CompanyRole } | null;
}, permission: Permission) {
  return hasAnyPermission(
    ctx.orgMembership?.role,
    ctx.activeMembership?.role,
    permission,
  );
}

export function orgCan(role: OrgRole | null | undefined, permission: Permission) {
  return role ? hasOrgPermission(role, permission) : false;
}

export function companyCan(role: CompanyRole | null | undefined, permission: Permission) {
  return role ? hasCompanyPermission(role, permission) : false;
}
