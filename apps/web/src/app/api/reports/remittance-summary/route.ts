import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { mockStatutoryPreview } from "@/lib/payroll/mock-calc";
import { remittanceDueDate, remittanceRuleLabelKey } from "@/lib/payroll/remittance-due";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "payroll.view");
  if (viewError) return viewError;

  const companyId = ctx!.activeCompany.id;
  const payRunId = new URL(request.url).searchParams.get("payRunId");

  const [foundation, payRun] = await Promise.all([
    prisma.companyPayrollFoundation.findUnique({ where: { companyId } }),
    payRunId
      ? prisma.payRun.findFirst({
          where: { id: payRunId, companyId },
          include: { payPeriod: true, items: true },
        })
      : prisma.payRun.findFirst({
          where: {
            companyId,
            status: { in: ["APPROVED", "PROCESSING", "FINALIZED", "PAID", "REVIEW"] },
          },
          orderBy: { updatedAt: "desc" },
          include: { payPeriod: true, items: true },
        }),
  ]);

  if (!payRun) {
    return jsonOk({ summary: null, message: "No payroll runs available yet." });
  }

  const statutory = payRun.items.reduce(
    (acc, item) => {
      const preview = mockStatutoryPreview(Number(item.grossPreview || 0));
      acc.employeeCpp += preview.cpp;
      acc.employerCpp += preview.cpp; // Sprint 2 guidance: employer CPP ≈ employee for display
      acc.employeeEi += preview.ei;
      acc.employerEi += preview.ei * 1.4;
      acc.tax += preview.tax;
      acc.gross += preview.grossPay;
      return acc;
    },
    { employeeCpp: 0, employerCpp: 0, employeeEi: 0, employerEi: 0, tax: 0, gross: 0 },
  );

  const remitterType = foundation?.remitterType || "REGULAR";
  const dueDate = remittanceDueDate(payRun.payPeriod.payDate, remitterType);
  const totalRemittance =
    statutory.employeeCpp +
    statutory.employerCpp +
    statutory.employeeEi +
    statutory.employerEi +
    statutory.tax;

  return jsonOk({
    summary: {
      payRunId: payRun.id,
      period: {
        label: payRun.payPeriod.label,
        payDate: payRun.payPeriod.payDate.toISOString(),
        startDate: payRun.payPeriod.startDate.toISOString(),
        endDate: payRun.payPeriod.endDate.toISOString(),
      },
      remitterType,
      remitterRuleKey: remittanceRuleLabelKey(remitterType),
      dueDate: dueDate.toISOString(),
      amounts: {
        employeeCpp: statutory.employeeCpp,
        employerCpp: statutory.employerCpp,
        employeeEi: statutory.employeeEi,
        employerEi: statutory.employerEi,
        incomeTax: statutory.tax,
        totalRemittance,
        grossPay: statutory.gross,
      },
      /** Sprint 2: mock guidance only — not CRA-final remittance. */
      estimateOnly: true,
      readOnly: true,
      disclaimer:
        "Remittance totals and due dates are estimates for guidance only. Final statutory calculation is Sprint 3.",
    },
  });
}
