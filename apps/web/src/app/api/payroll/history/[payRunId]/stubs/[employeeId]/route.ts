import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { buildPayStubPayload } from "@/lib/payroll/pay-stub";

/**
 * Estimate pay stub for one employee on a historical pay run.
 * Populates PayStatement / YearToDateTotal from mock statutory when missing.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ payRunId: string; employeeId: string }> },
) {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "payroll.view");
  if (viewError) return viewError;

  const { payRunId, employeeId } = await context.params;
  const stub = await buildPayStubPayload({
    companyId: ctx!.activeCompany.id,
    payRunId,
    employeeId,
  });
  if (!stub) return jsonError("Pay stub not found for this employee.", 404);
  return jsonOk({ stub });
}
