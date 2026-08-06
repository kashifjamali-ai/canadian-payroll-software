import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import {
  computeGrossTotals,
  getOrCreateCurrentPayRun,
  serializePayRunContext,
} from "@/lib/payroll/workflow";

/** Internal gross preview — customer UI uses review flow instead. */
export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const companyId = ctx!.activeCompany.id;
  const { payRun } = await getOrCreateCurrentPayRun(companyId);

  const result = await computeGrossTotals(payRun.id, companyId);
  if (!result) return jsonError("Pay run not found.", 404);

  await recordActivity({
    summary: `Payroll gross preview — ${result.totalGross.toFixed(2)} CAD`,
    action: "payroll.gross_preview",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId,
    entityType: "PayRun",
    entityId: payRun.id,
    metadata: { totalGross: result.totalGross },
    ...requestMeta(request),
  });

  return jsonOk({
    payRun: serializePayRunContext(result.payRun),
    totals: {
      totalGross: result.totalGross,
      totalNet: null,
      employeeCount: result.payRun.employeeCount,
    },
  });
}
