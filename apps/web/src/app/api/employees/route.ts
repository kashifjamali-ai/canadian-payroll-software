import { EmployeeStatus, EmploymentType, PayType, type Prisma } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { nextEmployeeNumber } from "@/lib/employees/number";
import { serializeEmployeeList } from "@/lib/employees/serialize";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  employeeNumber: z.string().trim().max(40).optional(),
  positionTitle: z.string().trim().max(120).optional().nullable(),
  employmentType: z.nativeEnum(EmploymentType).optional(),
  payType: z.nativeEnum(PayType).optional(),
  hourlyRate: z.number().min(0).optional().nullable(),
  salaryAmount: z.number().min(0).optional().nullable(),
  email: z.string().trim().email().max(200).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
});

export async function GET(request: Request) {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const permError = requirePermission(ctx!, "employee.view");
  if (permError) return permError;

  const url = new URL(request.url);
  const search = url.searchParams.get("search")?.trim() ?? "";
  const status = url.searchParams.get("status");
  const payType = url.searchParams.get("payType");
  const employmentType = url.searchParams.get("employmentType");
  const includeDrafts = url.searchParams.get("includeDrafts") === "1";

  const where: Prisma.EmployeeWhereInput = {
    companyId: ctx!.activeCompany.id,
  };

  if (!includeDrafts) {
    where.isDraft = false;
  }

  const and: Prisma.EmployeeWhereInput[] = [];

  if (status && status !== "ALL") {
    if (status === EmployeeStatus.DRAFT) {
      // Drafts may still have a stale ACTIVE status in older rows — treat isDraft as source of truth.
      and.push({ OR: [{ status: EmployeeStatus.DRAFT }, { isDraft: true }] });
    } else {
      where.status = status as EmployeeStatus;
      where.isDraft = false;
    }
  }

  if (payType && payType !== "ALL") {
    where.payType = payType as PayType;
  }

  if (employmentType && employmentType !== "ALL") {
    where.employmentType = employmentType as EmploymentType;
  }

  if (search) {
    and.push({
      OR: [
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { employeeNumber: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { positionTitle: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  if (and.length) where.AND = and;

  const employees = await prisma.employee.findMany({
    where,
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    include: {
      payGroup: { select: { id: true, name: true } },
      banking: true,
      taxProfile: true,
    },
  });

  return jsonOk({
    employees: employees.map(serializeEmployeeList),
  });
}

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const manageError = requirePermission(ctx!, "employee.manage");
  if (manageError) return manageError;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid employee data.");

  const companyId = ctx!.activeCompany.id;
  let employeeNumber = parsed.data.employeeNumber?.trim();
  if (!employeeNumber) {
    employeeNumber = await nextEmployeeNumber(companyId);
  }

  const existing = await prisma.employee.findUnique({
    where: { companyId_employeeNumber: { companyId, employeeNumber } },
  });
  if (existing) return jsonError("Employee number already exists.");

  const payType = parsed.data.payType ?? PayType.HOURLY;
  const employmentType = parsed.data.employmentType ?? EmploymentType.FULL_TIME;
  const hireDate = new Date();

  const employee = await prisma.$transaction(async (tx) => {
    const created = await tx.employee.create({
      data: {
        companyId,
        employeeNumber,
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        positionTitle: parsed.data.positionTitle,
        employmentType,
        payType,
        hourlyRate: payType === PayType.HOURLY ? parsed.data.hourlyRate : null,
        salaryAmount: payType === PayType.SALARY ? parsed.data.salaryAmount : null,
        email: parsed.data.email,
        phone: parsed.data.phone,
        status: EmployeeStatus.ACTIVE,
        isDraft: false,
        hireDate,
      },
    });

    await tx.employment.create({
      data: {
        employeeId: created.id,
        effectiveFrom: hireDate,
        positionTitle: parsed.data.positionTitle,
        employmentType,
        payType,
        hourlyRate: payType === PayType.HOURLY ? parsed.data.hourlyRate : null,
        salaryAmount: payType === PayType.SALARY ? parsed.data.salaryAmount : null,
        provinceCode: null,
      },
    });

    await tx.employeeBanking.create({ data: { employeeId: created.id } });
    await tx.employeeTaxProfile.create({
      data: { employeeId: created.id, taxYear: new Date().getFullYear() },
    });

    return created;
  });

  await recordActivity({
    summary: `Employee added: ${employee.firstName} ${employee.lastName}`,
    action: "employee.created",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId,
    entityType: "Employee",
    entityId: employee.id,
    ...requestMeta(request),
  });

  return jsonOk({ employee: serializeEmployeeList(employee) });
}
