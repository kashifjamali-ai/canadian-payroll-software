import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { mockStatutoryPreview } from "@/lib/payroll/mock-calc";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "payroll.view");
  if (viewError) return viewError;

  const companyId = ctx!.activeCompany.id;
  const payRunId = new URL(request.url).searchParams.get("payRunId");

  const payRun = payRunId
    ? await prisma.payRun.findFirst({
        where: { id: payRunId, companyId },
        include: {
          payPeriod: true,
          items: {
            include: {
              employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } },
            },
          },
        },
      })
    : await prisma.payRun.findFirst({
        where: {
          companyId,
          status: { in: ["APPROVED", "PROCESSING", "FINALIZED", "PAID", "REVIEW"] },
        },
        orderBy: { updatedAt: "desc" },
        include: {
          payPeriod: true,
          items: {
            include: {
              employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } },
            },
          },
        },
      });

  if (!payRun) {
    return jsonOk({ report: null, message: "No payroll runs available yet." });
  }

  const rows = payRun.items.map((item) => {
    const gross = Number(item.grossPreview || 0);
    const statutory = mockStatutoryPreview(gross);
    const deductions = Number(item.deductionAmount || 0);
    return {
      employeeId: item.employeeId,
      employeeNumber: item.employee.employeeNumber,
      name: `${item.employee.firstName} ${item.employee.lastName}`.trim(),
      gross: statutory.grossPay,
      cpp: statutory.cpp,
      ei: statutory.ei,
      tax: statutory.tax,
      deductions,
      net: Math.max(0, statutory.netPay - deductions),
    };
  });

  const totals = rows.reduce(
    (acc, row) => {
      acc.gross += row.gross;
      acc.cpp += row.cpp;
      acc.ei += row.ei;
      acc.tax += row.tax;
      acc.deductions += row.deductions;
      acc.net += row.net;
      return acc;
    },
    { gross: 0, cpp: 0, ei: 0, tax: 0, deductions: 0, net: 0 },
  );

  return jsonOk({
    report: {
      payRunId: payRun.id,
      status: payRun.status,
      period: {
        label: payRun.payPeriod.label,
        startDate: payRun.payPeriod.startDate.toISOString(),
        endDate: payRun.payPeriod.endDate.toISOString(),
        payDate: payRun.payPeriod.payDate.toISOString(),
      },
      rows,
      totals,
      /** Sprint 2: mock guidance only — not CRA-final statutory results. */
      estimateOnly: true,
      readOnly: true,
      disclaimer:
        "CPP, EI, tax, and net amounts are estimates for guidance only. Final statutory calculation is Sprint 3.",
    },
  });
}
