import {
  CompanyStatus,
  EmployeeStatus,
  InvitationStatus,
  OrganizationType,
  PayPeriodStatus,
  PayRunStatus,
} from "@prisma/client";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { mockStatutoryPreview } from "@/lib/payroll/mock-calc";
import { toDomainPayRunStatus } from "@/lib/payroll/status";
import { customerStepFromStatus } from "@/lib/payroll/workflow";
import { prisma } from "@/lib/prisma";

async function getAccountantDashboard(ctx: NonNullable<Awaited<ReturnType<typeof getApiTenant>>["ctx"]>) {
  if (!ctx.organization) {
    return jsonError("No active organization.", 404);
  }

  const permError = requirePermission(ctx, "org.clients.view");
  if (permError) return permError;

  const orgId = ctx.organization.id;
  const now = new Date();
  const dueWindowEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const { listAuthorizedCompanies } = await import("@/lib/tenant/authorized-companies");
  const authorized = await listAuthorizedCompanies({
    userId: ctx.user.id,
    organizationId: orgId,
    orgType: OrganizationType.ACCOUNTING_FIRM,
  });
  const companyIds = authorized.map((c) => c.id);

  const companies = companyIds.length
    ? await prisma.company.findMany({
        where: { id: { in: companyIds } },
        select: {
          id: true,
          setupStep: true,
          businessNumber: true,
          craPayrollAccount: true,
          payrollFoundation: {
            select: { payrollFrequency: true },
          },
        },
      })
    : [];

  const [
    payrollsDue,
    overduePayrolls,
    waitingForClientInput,
    pendingInvitations,
  ] = await Promise.all([
    companyIds.length
      ? prisma.payPeriod.count({
          where: {
            companyId: { in: companyIds },
            status: PayPeriodStatus.OPEN,
            payDate: { gte: now, lte: dueWindowEnd },
          },
        })
      : Promise.resolve(0),
    companyIds.length
      ? prisma.payPeriod.count({
          where: {
            companyId: { in: companyIds },
            status: PayPeriodStatus.OPEN,
            payDate: { lt: now },
          },
        })
      : Promise.resolve(0),
    companyIds.length
      ? prisma.payRun.count({
          where: {
            companyId: { in: companyIds },
            status: { in: [PayRunStatus.HOURS_ENTRY, PayRunStatus.REVIEW] },
          },
        })
      : Promise.resolve(0),
    companyIds.length
      ? prisma.invitation.count({
          where: {
            companyId: { in: companyIds },
            status: InvitationStatus.PENDING,
          },
        })
      : Promise.resolve(0),
  ]);

  const missingCompanySetup = companies.filter(
    (c) =>
      c.setupStep < 6 ||
      !c.businessNumber ||
      !c.craPayrollAccount ||
      !c.payrollFoundation?.payrollFrequency,
  ).length;

  return jsonOk({
    mode: OrganizationType.ACCOUNTING_FIRM,
    payrollsDue,
    overduePayrolls,
    waitingForClientInput,
    missingCompanySetup,
    pendingInvitations,
  });
}

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;

  if (ctx!.mode === OrganizationType.ACCOUNTING_FIRM) {
    return getAccountantDashboard(ctx!);
  }

  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const companyId = ctx!.activeCompany.id;
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const yearStart = new Date(now.getFullYear(), 0, 1);

  const [
    employeeCount,
    openPayPeriod,
    latestPayRun,
    nextCraFiling,
    pendingInvitationCount,
    missingBankingCount,
    payrollsThisYear,
    paidRunsThisMonth,
    recentPayrollRuns,
    recentEmployeeChanges,
    payrollFoundation,
  ] = await Promise.all([
    prisma.employee.count({
      where: { companyId, status: EmployeeStatus.ACTIVE, isDraft: false },
    }),
    prisma.payPeriod.findFirst({
      where: { companyId, status: PayPeriodStatus.OPEN },
      orderBy: { startDate: "desc" },
    }),
    prisma.payRun.findFirst({
      where: {
        companyId,
        status: {
          in: [
            PayRunStatus.DRAFT,
            PayRunStatus.HOURS_ENTRY,
            PayRunStatus.REVIEW,
            PayRunStatus.APPROVED,
            PayRunStatus.PROCESSING,
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      include: { payPeriod: true },
    }),
    prisma.craFiling.findFirst({
      where: { companyId, status: { not: "FILED" } },
      orderBy: { dueDate: "asc" },
    }),
    prisma.invitation.count({
      where: { companyId, status: InvitationStatus.PENDING },
    }),
    prisma.employee.count({
      where: {
        companyId,
        status: EmployeeStatus.ACTIVE,
        isDraft: false,
        OR: [
          { banking: { is: null } },
          { banking: { accountCiphertext: null, accountNumberMasked: null } },
        ],
      },
    }),
    // Completed workflow only — never treat legacy PAID as a real deposit event.
    prisma.payRun.count({
      where: {
        companyId,
        status: { in: [PayRunStatus.FINALIZED, PayRunStatus.APPROVED, PayRunStatus.PAID] },
        createdAt: { gte: yearStart },
      },
    }),
    prisma.payRun.findMany({
      where: {
        companyId,
        status: { in: [PayRunStatus.FINALIZED, PayRunStatus.APPROVED, PayRunStatus.PAID] },
        createdAt: { gte: monthStart },
      },
      select: { totalGross: true },
    }),
    prisma.payRun.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { payPeriod: true },
    }),
    prisma.activityEvent.findMany({
      where: {
        companyId,
        action: { in: ["employee.created", "employee.updated"] },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.companyPayrollFoundation.findUnique({
      where: { companyId },
      select: { autoRunEnabled: true, autoRunDaysBefore: true, remitterType: true },
    }),
  ]);

  const totalPayrollThisMonth = paidRunsThisMonth.reduce(
    (sum, run) => sum + Number(run.totalGross ?? 0),
    0,
  );

  const outstandingTasks: { id: string; label: string; href: string }[] = [];
  if (missingBankingCount > 0) {
    outstandingTasks.push({
      id: "missing-banking",
      label: `${missingBankingCount} employee(s) missing banking`,
      href: "/employees",
    });
  }
  if (pendingInvitationCount > 0) {
    outstandingTasks.push({
      id: "pending-invites",
      label: `${pendingInvitationCount} pending invitation(s)`,
      href: "/company-settings",
    });
  }
  if (
    latestPayRun &&
    latestPayRun.status !== PayRunStatus.FINALIZED &&
    latestPayRun.status !== PayRunStatus.PAID &&
    latestPayRun.status !== PayRunStatus.APPROVED
  ) {
    outstandingTasks.push({
      id: "open-payroll",
      label: `Open payroll (${latestPayRun.payPeriod.label})`,
      href: "/payroll",
    });
  }

  const nextPayDate = openPayPeriod?.payDate ?? latestPayRun?.payPeriod?.payDate ?? null;

  // Same source of truth as /api/reports/remittance-summary (PD7A estimate).
  // Only expose a dollar amount when that report would have data — never link to an empty report.
  const remittancePayRun = await prisma.payRun.findFirst({
    where: {
      companyId,
      status: {
        in: [
          PayRunStatus.APPROVED,
          PayRunStatus.PROCESSING,
          PayRunStatus.FINALIZED,
          PayRunStatus.PAID,
          PayRunStatus.REVIEW,
        ],
      },
    },
    orderBy: { updatedAt: "desc" },
    include: { items: true, payPeriod: true },
  });

  let craRemittanceAmount: number | null = null;
  let craRemittancePayRunId: string | null = null;
  if (remittancePayRun && remittancePayRun.items.length > 0) {
    const totalRemittance = remittancePayRun.items.reduce((sum, item) => {
      const preview = mockStatutoryPreview(Number(item.grossPreview || 0));
      return (
        sum +
        preview.cpp +
        preview.cpp + // employer CPP ≈ employee (Sprint 2 display)
        preview.ei +
        preview.ei * 1.4 +
        preview.tax
      );
    }, 0);
    craRemittanceAmount = Math.round(totalRemittance * 100) / 100;
    craRemittancePayRunId = remittancePayRun.id;
  }

  return jsonOk({
    mode: OrganizationType.EMPLOYER,
    employeeCount,
    activeEmployeeCount: employeeCount,
    upcomingPayroll: openPayPeriod
      ? {
          label: openPayPeriod.label,
          payDate: openPayPeriod.payDate.toISOString(),
          status: latestPayRun?.status ?? null,
        }
      : null,
    payrollsThisYear,
    totalPayrollThisMonth,
    /** @deprecated date ISO — prefer craRemittanceAmount for dashboard display. */
    craRemittanceDue: nextCraFiling?.dueDate?.toISOString() ?? null,
    craRemittanceDueDate: nextCraFiling?.dueDate?.toISOString() ?? null,
    craRemittanceAmount,
    craRemittancePayRunId,
    autoRunEnabled: Boolean(payrollFoundation?.autoRunEnabled),
    autoRunDaysBefore: payrollFoundation?.autoRunDaysBefore ?? 2,
    outstandingTasks,
    pendingInvitationCount,
    nextPayDate: nextPayDate?.toISOString() ?? null,
    /** @deprecated raw DB enum — kept for backward compat; use payrollDomainStatus. */
    payrollStatus: latestPayRun?.status ?? null,
    payrollDomainStatus: latestPayRun ? toDomainPayRunStatus(latestPayRun.status).status : null,
    payrollStep: latestPayRun ? customerStepFromStatus(latestPayRun.status) : null,
    currentPayRunLocked: latestPayRun
      ? ["APPROVED", "COMPLETED", "VOIDED", "REVERSED"].includes(
          toDomainPayRunStatus(latestPayRun.status).status,
        )
      : false,
    currentPayPeriod: openPayPeriod
      ? {
          label: openPayPeriod.label,
          startDate: openPayPeriod.startDate.toISOString(),
          endDate: openPayPeriod.endDate.toISOString(),
          payDate: openPayPeriod.payDate.toISOString(),
        }
      : null,
    recentPayrollRuns: recentPayrollRuns.map((run) => {
      const domain = toDomainPayRunStatus(run.status);
      return {
        id: run.id,
        label: run.payPeriod.label,
        status: domain.status,
        legacyMockPaid: domain.legacyMockPaid,
        totalGross: run.totalGross ? Number(run.totalGross) : null,
        totalNet: null,
        grossEstimateOnly: true,
        paidAt: null,
        createdAt: run.createdAt.toISOString(),
      };
    }),
    recentEmployeeChanges: recentEmployeeChanges.map((event) => ({
      id: event.id,
      summary: event.summary,
      action: event.action,
      createdAt: event.createdAt.toISOString(),
    })),
  });
}
