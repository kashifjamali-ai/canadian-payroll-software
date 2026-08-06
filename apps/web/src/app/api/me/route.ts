import { getSessionFromCookies } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api";
import { permissionSummary } from "@/lib/api-tenant";
import { dedupeCompanyMemberships } from "@/lib/tenant/guards";
import { OrganizationType } from "@prisma/client";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return jsonError("Unauthorized", 401);
  }

  const user = session.user;
  const orgMembership =
    user.memberships.find((m) => m.organizationId === user.activeOrganizationId) ||
    user.memberships[0] ||
    null;

  const organization = orgMembership?.organization || user.activeOrganization || null;
  const mode: OrganizationType = organization?.type || OrganizationType.EMPLOYER;

  const memberships = dedupeCompanyMemberships(
    user.companyMemberships.filter((m) => m.company.status !== "ARCHIVED"),
  );

  let activeCompanyId = user.activeCompanyId;
  if (!activeCompanyId || !memberships.some((m) => m.companyId === activeCompanyId)) {
    activeCompanyId = memberships[0]?.companyId ?? null;
  }

  const activeMembership = memberships.find((m) => m.companyId === activeCompanyId) ?? null;

  const companies = memberships.map((m) => ({
    id: m.company.id,
    legalName: m.company.legalName,
    operatingName: m.company.operatingName,
    provinceCode: m.company.provinceCode,
    role: m.role,
    status: m.company.status,
    clientStatus: m.company.clientStatus,
  }));

  const permissions = permissionSummary(
    orgMembership?.role,
    activeMembership?.role,
  );

  return jsonOk({
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      preferredName: user.preferredName,
      jobTitle: user.jobTitle,
      phone: user.phone,
      timezone: user.timezone,
      preferredLocale: user.preferredLocale,
      mfaEnabled: user.mfaEnabled,
      emailVerified: Boolean(user.emailVerifiedAt),
      accountTypeIntent: user.accountTypeIntent,
      activeCompanyId,
      activeOrganizationId: user.activeOrganizationId,
    },
    mode,
    organization: organization
      ? {
          id: organization.id,
          name: organization.name,
          type: organization.type,
        }
      : null,
    orgRole: orgMembership?.role ?? null,
    activeCompany: activeMembership
      ? {
          id: activeMembership.company.id,
          legalName: activeMembership.company.legalName,
          role: activeMembership.role,
        }
      : null,
    companies,
    orgRoles: user.memberships.map((m) => ({
      organizationId: m.organizationId,
      role: m.role,
      organizationName: m.organization.name,
      organizationType: m.organization.type,
    })),
    permissions,
  });
}
