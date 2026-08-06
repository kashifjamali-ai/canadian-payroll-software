import { OrganizationType } from "@prisma/client";
import { jsonError } from "@/lib/api";
import { requireApiUser } from "@/lib/api-guard";
import {
  hasAnyPermission,
  orgPermissions,
  companyPermissions,
  type Permission,
} from "@/lib/rbac/permissions";
import { dedupeCompanyMemberships } from "@/lib/tenant/guards";
import { prisma } from "@/lib/prisma";

export async function getApiTenant() {
  const { error, session } = await requireApiUser();
  if (error || !session) {
    return { error: error ?? jsonError("Unauthorized", 401), ctx: null };
  }

  const user = session.user;
  const orgMembership =
    user.memberships.find((m) => m.organizationId === user.activeOrganizationId) ||
    user.memberships[0] ||
    null;

  const organization =
    orgMembership?.organization || user.activeOrganization || null;
  const mode: OrganizationType =
    organization?.type || OrganizationType.EMPLOYER;

  const memberships = dedupeCompanyMemberships(
    user.companyMemberships.filter((m) => m.company.status !== "ARCHIVED"),
  );

  let activeCompanyId = user.activeCompanyId;
  if (
    activeCompanyId &&
    !memberships.some((m) => m.companyId === activeCompanyId)
  ) {
    activeCompanyId = null;
  }
  if (!activeCompanyId && mode === OrganizationType.EMPLOYER) {
    activeCompanyId = memberships[0]?.companyId ?? null;
  }

  const activeMembership =
    memberships.find((m) => m.companyId === activeCompanyId) ?? null;
  const activeCompany = activeMembership?.company ?? null;

  return {
    error: null,
    ctx: {
      session,
      user,
      orgMembership,
      organization,
      mode,
      memberships,
      activeMembership,
      activeCompany,
      activeCompanyId,
    },
  };
}

export function requirePermission(
  ctx: NonNullable<Awaited<ReturnType<typeof getApiTenant>>["ctx"]>,
  permission: Permission,
) {
  const allowed = hasAnyPermission(
    ctx.orgMembership?.role,
    ctx.activeMembership?.role,
    permission,
  );
  if (!allowed) {
    return jsonError("Forbidden", 403);
  }
  return null;
}

export async function assertCompanyAccess(userId: string, companyId: string) {
  const membership = await prisma.companyMembership.findUnique({
    where: { userId_companyId: { userId, companyId } },
    include: { company: { include: { organization: true } } },
  });
  if (!membership || membership.company.status === "ARCHIVED") {
    return null;
  }
  const orgMembership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: {
        userId,
        organizationId: membership.company.organizationId,
      },
    },
  });
  return { membership, orgMembership, company: membership.company };
}

export function permissionSummary(
  orgRole: Parameters<typeof orgPermissions>[0] | null | undefined,
  companyRole: Parameters<typeof companyPermissions>[0] | null | undefined,
) {
  const perms = new Set<string>();
  if (orgRole) orgPermissions(orgRole).forEach((p) => perms.add(p));
  if (companyRole) companyPermissions(companyRole).forEach((p) => perms.add(p));
  return [...perms];
}
