import { EmployeeStatus, PayRunStatus } from "@prisma/client";
import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { mockGrossPreview } from "@/lib/payroll/mock-calc";
import { sumLines, type PayLineItem } from "@/lib/payroll/pay-codes";
import {
  isEditablePayRunStatus,
  toDomainPayRunStatus,
} from "@/lib/payroll/status";
import {
  getOrCreateCurrentPayRun,
  serializePayrollItem,
  submitForReview,
} from "@/lib/payroll/workflow";
import { prisma } from "@/lib/prisma";

const lineItemSchema = z.object({
  id: z.string(),
  kind: z.enum(["INCOME", "DEDUCTION", "BENEFIT"]),
  code: z.string(),
  label: z.string(),
  amount: z.number().min(0),
  note: z.string().optional(),
});

const hoursItemSchema = z.object({
  employeeId: z.string(),
  regularHours: z.number().min(0).default(0),
  overtimeHours: z.number().min(0).default(0),
  vacationHours: z.number().min(0).default(0),
  statHolidayHours: z.number().min(0).default(0),
  sickHours: z.number().min(0).default(0),
  bonusAmount: z.number().min(0).default(0),
  commissionAmount: z.number().min(0).default(0),
  vacationPayout: z.number().min(0).default(0),
  pieceUnits: z.number().min(0).default(0),
  miles: z.number().min(0).default(0),
  salaryPeriodAmount: z.number().min(0).optional().nullable(),
  expenseReimbursement: z.number().min(0).default(0),
  otherIncome: z.number().min(0).default(0),
  deductionAmount: z.number().min(0).default(0),
  benefitAmount: z.number().min(0).default(0),
  hourlyRate: z.number().min(0).optional().nullable(),
  pieceRate: z.number().min(0).optional().nullable(),
  lineItems: z.array(lineItemSchema).optional(),
});

/** When lineItems are provided, derive scalar totals from them (vacationPayout stays scalar). */
function amountsFromLineItems(lines: PayLineItem[], vacationPayout: number) {
  let bonusAmount = 0;
  let commissionAmount = 0;
  let expenseReimbursement = 0;
  let otherIncome = 0;

  for (const line of lines) {
    if (line.kind !== "INCOME") continue;
    const amt = Number(line.amount || 0);
    if (line.code === "BONUS") bonusAmount += amt;
    else if (line.code === "COMMISSION") commissionAmount += amt;
    else if (line.code === "EXPENSE") expenseReimbursement += amt;
    else otherIncome += amt;
  }

  return {
    bonusAmount,
    commissionAmount,
    expenseReimbursement,
    otherIncome,
    deductionAmount: sumLines(lines, "DEDUCTION"),
    benefitAmount: sumLines(lines, "BENEFIT"),
    vacationPayout,
  };
}

const postSchema = z.object({
  items: z.array(hoursItemSchema).min(1),
  submitForReview: z.boolean().optional(),
});

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "payroll.view");
  if (viewError) return viewError;

  const companyId = ctx!.activeCompany.id;
  const { payRun } = await getOrCreateCurrentPayRun(companyId);

  const items = await prisma.payrollItem.findMany({
    where: { payRunId: payRun.id },
    include: { employee: true },
    orderBy: { employee: { lastName: "asc" } },
  });

  const activeEmployees = await prisma.employee.findMany({
    where: {
      companyId,
      status: EmployeeStatus.ACTIVE,
      payrollActive: true,
      isDraft: false,
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });

  const domain = toDomainPayRunStatus(payRun.status);
  return jsonOk({
    payRunId: payRun.id,
    status: domain.status,
    locked: !isEditablePayRunStatus(payRun.status),
    approvedAt: payRun.approvedAt?.toISOString() ?? null,
    version: payRun.version,
    items: items.map(serializePayrollItem),
    activeEmployees: activeEmployees.map((e) => ({
      id: e.id,
      name: `${e.firstName} ${e.lastName}`,
      payType: e.payType,
      hourlyRate: e.hourlyRate ? Number(e.hourlyRate) : null,
      salaryAmount: e.salaryAmount ? Number(e.salaryAmount) : null,
      perMileRate: e.perMileRate ? Number(e.perMileRate) : null,
      pieceRate: e.pieceRate ? Number(e.pieceRate) : null,
      commissionRate: e.commissionRate ? Number(e.commissionRate) : null,
      basePayAmount: e.basePayAmount ? Number(e.basePayAmount) : null,
      defaultRegularHours: e.defaultRegularHours ? Number(e.defaultRegularHours) : null,
      overtimeMultiplier: e.overtimeMultiplier ? Number(e.overtimeMultiplier) : 1.5,
    })),
  });
}

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const enterError = requirePermission(ctx!, "payroll.enter");
  if (enterError) return enterError;

  const body = await request.json().catch(() => null);
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid pay entry data.");

  const companyId = ctx!.activeCompany.id;
  const { payRun } = await getOrCreateCurrentPayRun(companyId);

  if (payRun.status !== PayRunStatus.DRAFT && payRun.status !== PayRunStatus.HOURS_ENTRY) {
    return jsonError("This payroll is locked or in review and cannot be edited here.", 400);
  }

  const employeeIds = parsed.data.items.map((i) => i.employeeId);
  const employees = await prisma.employee.findMany({
    where: { id: { in: employeeIds }, companyId, isDraft: false },
  });
  const employeeMap = new Map(employees.map((e) => [e.id, e]));

  for (const item of parsed.data.items) {
    const employee = employeeMap.get(item.employeeId);
    if (!employee) continue;

    const rate = item.hourlyRate ?? (employee.hourlyRate ? Number(employee.hourlyRate) : 0);
    const pieceRate = item.pieceRate ?? (employee.pieceRate ? Number(employee.pieceRate) : 0);
    const lineItems = (item.lineItems ?? []) as PayLineItem[];
    // Wizard sends scalar earnings (bonus/commission/…) plus optional lineItems for
    // deductions. Prefer line-derived amounts when present; otherwise keep scalars
    // so empty lineItems[] does not wipe primary commission / bonus entry.
    const fromLines =
      item.lineItems !== undefined
        ? amountsFromLineItems(lineItems, item.vacationPayout)
        : null;
    const amounts = {
      bonusAmount:
        fromLines && fromLines.bonusAmount > 0 ? fromLines.bonusAmount : item.bonusAmount,
      commissionAmount:
        fromLines && fromLines.commissionAmount > 0
          ? fromLines.commissionAmount
          : item.commissionAmount,
      expenseReimbursement:
        fromLines && fromLines.expenseReimbursement > 0
          ? fromLines.expenseReimbursement
          : item.expenseReimbursement,
      otherIncome:
        fromLines && fromLines.otherIncome > 0 ? fromLines.otherIncome : item.otherIncome,
      deductionAmount:
        fromLines && fromLines.deductionAmount > 0
          ? fromLines.deductionAmount
          : item.deductionAmount,
      benefitAmount:
        fromLines && fromLines.benefitAmount > 0 ? fromLines.benefitAmount : item.benefitAmount,
      vacationPayout: item.vacationPayout,
    };

    const grossPreview = mockGrossPreview({
      payType: employee.payType,
      hourlyRate: rate,
      salaryAmount: employee.salaryAmount ? Number(employee.salaryAmount) : null,
      perMileRate: employee.perMileRate ? Number(employee.perMileRate) : null,
      pieceRate,
      pieceUnits: item.pieceUnits,
      miles: item.miles,
      salaryPeriodAmount: item.salaryPeriodAmount,
      basePayAmount: employee.basePayAmount ? Number(employee.basePayAmount) : null,
      commissionRate: employee.commissionRate ? Number(employee.commissionRate) : null,
      regularHours: item.regularHours,
      overtimeHours: item.overtimeHours,
      vacationHours: item.vacationHours,
      statHolidayHours: item.statHolidayHours,
      sickHours: item.sickHours,
      bonusAmount: amounts.bonusAmount,
      commissionAmount: amounts.commissionAmount,
      vacationPayout: amounts.vacationPayout,
      expenseReimbursement: amounts.expenseReimbursement,
      otherIncome: amounts.otherIncome,
      deductionAmount: amounts.deductionAmount,
      benefitAmount: amounts.benefitAmount,
      overtimeMultiplier: employee.overtimeMultiplier
        ? Number(employee.overtimeMultiplier)
        : 1.5,
    });

    const itemData = {
      payType: employee.payType,
      hourlyRate: rate,
      salaryAmount: employee.salaryAmount,
      pieceRate,
      regularHours: item.regularHours,
      overtimeHours: item.overtimeHours,
      vacationHours: item.vacationHours,
      statHolidayHours: item.statHolidayHours,
      sickHours: item.sickHours,
      bonusAmount: amounts.bonusAmount,
      commissionAmount: amounts.commissionAmount,
      vacationPayout: amounts.vacationPayout,
      pieceUnits: item.pieceUnits,
      miles: item.miles,
      salaryPeriodAmount: item.salaryPeriodAmount,
      expenseReimbursement: amounts.expenseReimbursement,
      otherIncome: amounts.otherIncome,
      deductionAmount: amounts.deductionAmount,
      benefitAmount: amounts.benefitAmount,
      lineItems: item.lineItems !== undefined ? lineItems : undefined,
      grossPreview,
    };

    await prisma.payrollItem.upsert({
      where: { payRunId_employeeId: { payRunId: payRun.id, employeeId: item.employeeId } },
      update: {
        ...itemData,
        netPreview: null,
      },
      create: {
        payRunId: payRun.id,
        employeeId: item.employeeId,
        ...itemData,
      },
    });
  }

  const itemCount = await prisma.payrollItem.count({ where: { payRunId: payRun.id } });
  await prisma.payRun.update({
    where: { id: payRun.id },
    data: { employeeCount: itemCount, status: PayRunStatus.HOURS_ENTRY },
  });

  await recordActivity({
    summary: `Pay entry saved (${itemCount} employees)`,
    action: "payroll.hours_saved",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId,
    entityType: "PayRun",
    entityId: payRun.id,
    ...requestMeta(request),
  });

  if (parsed.data.submitForReview) {
    const review = await submitForReview(payRun.id, companyId);
    if (!review.ok) {
      return jsonError(review.errors[0]?.message ?? "Validation failed.", 400, {
        errors: review.errors,
        warnings: review.warnings,
      });
    }
    return jsonOk({
      ok: true,
      payRunId: payRun.id,
      redirectTo: "/payroll/review",
      status: PayRunStatus.REVIEW,
      warnings: review.warnings,
    });
  }

  return jsonOk({ ok: true, payRunId: payRun.id });
}
