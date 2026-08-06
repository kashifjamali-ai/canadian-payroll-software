import { CompanyStatus, OrganizationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type AuthorizedCompany = {
  id: string;
  legalName: string;
  operatingName: string | null;
  provinceCode: string;
  status: CompanyStatus;
  clientStatus: CompanyStatus;
  role: string;
  organizationId: string;
  /** True when company is not yet ACTIVE for day-to-day payroll. */
  needsSetup: boolean;
};

/**
 * Canonical authorized company/client set for an accountant or employer user.
 * Selector and Clients list must both use this (membership-based).
 */
export async function listAuthorizedCompanies(input: {
  userId: string;
  organizationId: string;
  orgType: OrganizationType;
}): Promise<AuthorizedCompany[]> {
  const memberships = await prisma.companyMembership.findMany({
    where: {
      userId: input.userId,
      company: {
        organizationId: input.organizationId,
        status: { not: CompanyStatus.ARCHIVED },
      },
    },
    include: {
      company: true,
    },
    orderBy: { company: { legalName: "asc" } },
  });

  const seen = new Set<string>();
  const result: AuthorizedCompany[] = [];

  for (const m of memberships) {
    if (seen.has(m.companyId)) continue;
    seen.add(m.companyId);
    const c = m.company;
    const needsSetup =
      c.status === CompanyStatus.ONBOARDING ||
      c.status === CompanyStatus.PROSPECT ||
      c.clientStatus === CompanyStatus.ONBOARDING ||
      c.clientStatus === CompanyStatus.PROSPECT;

    result.push({
      id: c.id,
      legalName: c.legalName,
      operatingName: c.operatingName,
      provinceCode: c.provinceCode,
      status: c.status,
      clientStatus: c.clientStatus,
      role: m.role,
      organizationId: c.organizationId,
      needsSetup,
    });
  }

  return result;
}

/** Companies the user may switch into (ACTIVE or ONBOARDING/PROSPECT for continue-setup). */
export function canSwitchIntoCompany(status: CompanyStatus): boolean {
  return (
    status === CompanyStatus.ACTIVE ||
    status === CompanyStatus.ONBOARDING ||
    status === CompanyStatus.PROSPECT
  );
}
