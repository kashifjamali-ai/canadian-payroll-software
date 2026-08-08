import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import {
  serializePayRunContext,
  serializePayrollItem,
} from "@/lib/payroll/workflow";
import { toDomainPayRunStatus } from "@/lib/payroll/status";
import { prisma } from "@/lib/prisma";

/**
 * Read-only detail for a specific historical pay run.
 * Does not create or resume the current payroll wizard.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ payRunId: string }> },
) {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "payroll.view");
  if (viewError) return viewError;

  const { payRunId } = await context.params;
  const companyId = ctx!.activeCompany.id;

  const payRun = await prisma.payRun.findFirst({
    where: { id: payRunId, companyId },
    include: {
      payPeriod: true,
      reversesPayRun: { select: { id: true, payrollNumber: true } },
      reversedByPayRun: { select: { id: true, payrollNumber: true } },
      items: {
        include: { employee: true },
        orderBy: { employee: { lastName: "asc" } },
      },
    },
  });

  if (!payRun) return jsonError("Payroll not found.", 404);

  const domain = toDomainPayRunStatus(payRun.status);
  const canVoid =
    (domain.status === "COMPLETED" || domain.status === "APPROVED") &&
    !payRun.reversedByPayRun &&
    !payRun.reversesPayRunId;
  const canDelete =
    domain.status === "DRAFT" ||
    domain.status === "ENTER_PAY" ||
    domain.status === "REVIEW";

  const snapshot =
    payRun.snapshotJson && typeof payRun.snapshotJson === "object"
      ? payRun.snapshotJson
      : null;

  return jsonOk({
    run: {
      ...serializePayRunContext(payRun),
      canVoid,
      canDelete,
      readOnly: !canDelete,
    },
    items: payRun.items.map(serializePayrollItem),
    snapshot,
  });
}
