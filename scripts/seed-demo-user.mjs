import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const password = "WageHubDemo1!A";

async function ensurePayGroup(companyId, name, frequency) {
  return prisma.payGroup.upsert({
    where: { companyId_name: { companyId, name } },
    update: { frequency },
    create: { companyId, name, frequency },
  });
}

async function ensureDemoEmployee(companyId, input) {
  const existing = await prisma.employee.findFirst({
    where: {
      companyId,
      firstName: input.firstName,
      lastName: input.lastName,
      isDraft: false,
    },
  });
  if (existing) {
    return prisma.employee.update({
      where: { id: existing.id },
      data: {
        payGroupId: input.payGroupId,
        status: "ACTIVE",
        payrollActive: true,
        payType: input.payType,
        hourlyRate: input.payType === "HOURLY" ? input.hourlyRate : null,
        salaryAmount: input.payType === "SALARY" ? input.salaryAmount : null,
      },
    });
  }

  const count = await prisma.employee.count({ where: { companyId } });
  const employeeNumber = `E${String(count + 1).padStart(4, "0")}`;
  const hireDate = new Date();
  return prisma.employee.create({
    data: {
      companyId,
      employeeNumber,
      firstName: input.firstName,
      lastName: input.lastName,
      status: "ACTIVE",
      isDraft: false,
      payrollActive: true,
      employmentType: "FULL_TIME",
      payType: input.payType,
      hourlyRate: input.payType === "HOURLY" ? input.hourlyRate : null,
      salaryAmount: input.payType === "SALARY" ? input.salaryAmount : null,
      defaultRegularHours: input.payType === "HOURLY" ? 80 : null,
      hireDate,
      payGroupId: input.payGroupId,
      banking: { create: {} },
      taxProfile: { create: { taxYear: new Date().getFullYear() } },
      employments: {
        create: {
          effectiveFrom: hireDate,
          employmentType: "FULL_TIME",
          payType: input.payType,
          hourlyRate: input.payType === "HOURLY" ? input.hourlyRate : null,
          salaryAmount: input.payType === "SALARY" ? input.salaryAmount : null,
        },
      },
    },
  });
}

async function ensureCompany(orgId, userId, legalName, operatingName, provinceCode, options = {}) {
  const profile = {
    operatingName,
    provinceCode,
    businessNumber: options.businessNumber ?? null,
    addressLine1: options.addressLine1 ?? null,
    addressLine2: options.addressLine2 ?? null,
    city: options.city ?? null,
    postalCode: options.postalCode ?? null,
  };
  let company = await prisma.company.findFirst({
    where: { organizationId: orgId, legalName },
  });
  if (!company) {
    company = await prisma.company.create({
      data: {
        organizationId: orgId,
        legalName,
        ...profile,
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
  } else if (options.seedLetterhead) {
    // Keep demo letterhead complete for contractor receipts / pay stubs.
    company = await prisma.company.update({
      where: { id: company.id },
      data: profile,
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

  if (options.seedPayGroups) {
    const monthly = await ensurePayGroup(company.id, "Monthly salaried", "MONTHLY");
    const biweekly = await ensurePayGroup(company.id, "Bi-weekly hourly", "BIWEEKLY");
    await ensureDemoEmployee(company.id, {
      firstName: "Sam",
      lastName: "Nguyen",
      payType: "SALARY",
      salaryAmount: 72000,
      payGroupId: monthly.id,
    });
    await ensureDemoEmployee(company.id, {
      firstName: "Riley",
      lastName: "Patel",
      payType: "HOURLY",
      hourlyRate: 28.5,
      payGroupId: biweekly.id,
    });
  }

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
      await ensureCompany(org.id, user.id, c.legalName, c.operatingName, c.provinceCode, {
        seedPayGroups: Boolean(c.seedPayGroups),
        seedLetterhead: Boolean(c.seedLetterhead),
        businessNumber: c.businessNumber,
        addressLine1: c.addressLine1,
        addressLine2: c.addressLine2,
        city: c.city,
        postalCode: c.postalCode,
      }),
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
        seedPayGroups: true,
        seedLetterhead: true,
        businessNumber: "123456789RC0001",
        addressLine1: "123 Main Street",
        city: "Saskatoon",
        postalCode: "S7K 0A1",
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
