import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import {
  approvePayRun,
  getOrCreateCurrentPayRun,
  serializePayRunContext,
} from "@/lib/payroll/workflow";

/** Legacy run endpoint — approves and locks payroll (domain COMPLETED), not fake PAID. */
export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const companyId = ctx!.activeCompany.id;
  const { payRun } = await getOrCreateCurrentPayRun(companyId);

  const result = await approvePayRun(payRun.id, companyId, {
    approvedByUserId: ctx!.user.id,
  });
  if (result && "conflict" in result && result.conflict) {
    return jsonError("Payroll was updated by another session. Reload and try again.", 409);
  }
  if (!result || !("payRun" in result) || !result.payRun) {
    return jsonError("Pay run is not ready for approval.", 400);
  }

  await recordActivity({
    summary: `Payroll ${result.payrollNumber} approved and locked — ${payRun.payPeriod.label}`,
    action: "payroll.completed",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId,
    entityType: "PayRun",
    entityId: payRun.id,
    ...requestMeta(request),
  });

  return jsonOk({
    payRun: serializePayRunContext({ ...result.payRun, payPeriod: payRun.payPeriod }),
    totals: {
      totalGross: result.totalGross,
      totalNet: null,
      employeeCount: result.payRun.employeeCount,
    },
    payrollNumber: result.payrollNumber,
  });
}
