import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const password = "WageHubDemo1!A";

async function ensureCompany(orgId, userId, legalName, operatingName, provinceCode) {
  let company = await prisma.company.findFirst({
    where: { organizationId: orgId, legalName },
  });
  if (!company) {
    company = await prisma.company.create({
      data: {
        organizationId: orgId,
        legalName,
        operatingName,
        provinceCode,
        createdByUserId: userId,
        clientStatus: "ACTIVE",
        status: "ACTIVE",
        setupStep: 6,
        payrollFoundation: {
          create: {
            payrollFrequency: "BIWEEKLY",
            defaultPaymentMethod: "DIRECT_DEPOSIT",
            remittanceFrequency: "MONTHLY",
          },
        },
      },
    });
  }
  await prisma.companyMembership.upsert({
    where: {
      userId_companyId: { userId, companyId: company.id },
    },
    update: { role: "COMPANY_ADMIN" },
    create: {
      userId,
      companyId: company.id,
      role: "COMPANY_ADMIN",
    },
  });
  return company;
}

async function seedUser(input) {
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({
    where: { email: input.email },
    update: {
      passwordHash,
      emailNormalized: input.email,
      emailVerifiedAt: new Date(),
      firstName: input.firstName,
      lastName: input.lastName,
      accountTypeIntent: input.accountTypeIntent,
      mfaEnabled: false,
    },
    create: {
      email: input.email,
      emailNormalized: input.email,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      emailVerifiedAt: new Date(),
      accountTypeIntent: input.accountTypeIntent,
    },
  });

  let org = await prisma.organization.findFirst({
    where: { name: input.orgName },
  });
  if (!org) {
    org = await prisma.organization.create({
      data: { name: input.orgName, type: input.orgType },
    });
  } else {
    org = await prisma.organization.update({
      where: { id: org.id },
      data: { type: input.orgType },
    });
  }

  await prisma.membership.upsert({
    where: {
      userId_organizationId: {
        userId: user.id,
        organizationId: org.id,
      },
    },
    update: { role: "ORG_ADMIN" },
    create: {
      userId: user.id,
      organizationId: org.id,
      role: "ORG_ADMIN",
    },
  });

  const createdCompanies = [];
  for (const c of input.companies) {
    createdCompanies.push(
      await ensureCompany(org.id, user.id, c.legalName, c.operatingName, c.provinceCode),
    );
  }

  const keepIds = createdCompanies.map((c) => c.id);
  await prisma.companyMembership.deleteMany({
    where: {
      userId: user.id,
      companyId: { notIn: keepIds.length ? keepIds : ["__none__"] },
      company: { organizationId: org.id },
    },
  });

  await prisma.user.update({
    where: { id: user.id },
    data: {
      activeOrganizationId: org.id,
      activeCompanyId: createdCompanies[0]?.id ?? null,
    },
  });

  return { user, org, companies: createdCompanies };
}

async function main() {
  const employer = await seedUser({
    email: "avery.employer@example.test",
    firstName: "Avery",
    lastName: "Employer",
    accountTypeIntent: "EMPLOYER",
    orgName: "Prairie Employer Org",
    orgType: "EMPLOYER",
    // Single company so employer header shows name only (no selector).
    companies: [
      {
        legalName: "Prairie Demo Payroll Inc.",
        operatingName: "Prairie Demo",
        provinceCode: "SK",
      },
    ],
  });

  const accountant = await seedUser({
    email: "jordan.accountant@example.test",
    firstName: "Jordan",
    lastName: "Accountant",
    accountTypeIntent: "ACCOUNTING_FIRM",
    orgName: "FigureTax Demo Firm",
    orgType: "ACCOUNTING_FIRM",
    companies: [
      {
        legalName: "Client Maple Holdings Ltd.",
        operatingName: "Maple Holdings",
        provinceCode: "AB",
      },
      {
        legalName: "Client Northern Lights Ltd.",
        operatingName: "Northern Lights",
        provinceCode: "ON",
      },
    ],
  });

  console.log("SEED_OK");
  console.log("EMPLOYER_EMAIL=avery.employer@example.test");
  console.log("ACCOUNTANT_EMAIL=jordan.accountant@example.test");
  console.log("PASSWORD=WageHubDemo1!A");
  console.log(`EMPLOYER_COMPANY1=${employer.companies[0]?.legalName}`);
  console.log(`ACCOUNTANT_CLIENT=${accountant.companies[0]?.legalName}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
