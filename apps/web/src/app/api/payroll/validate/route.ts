import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import {
  getOrCreateCurrentPayRun,
  notifyMissingBanking,
  validatePayRunInternal,
} from "@/lib/payroll/workflow";

/** Internal validation on save/review — not a customer workflow step. */
export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const companyId = ctx!.activeCompany.id;
  const { payRun } = await getOrCreateCurrentPayRun(companyId);
  const result = await validatePayRunInternal(payRun.id, companyId);

  if (!result.payRun) return jsonError("Pay run not found.", 404);

  if (result.warnings?.length) {
    await notifyMissingBanking(companyId, ctx!.organization?.id, result.warnings);
  }

  if (!result.ok) {
    return jsonOk({
      ok: false,
      errors: result.errors,
      warnings: result.warnings,
      payRunId: payRun.id,
      status: payRun.status,
    });
  }

  await recordActivity({
    summary: `Payroll validated for ${payRun.payPeriod.label}`,
    action: "payroll.validated",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId,
    entityType: "PayRun",
    entityId: payRun.id,
    ...requestMeta(request),
  });

  return jsonOk({
    ok: true,
    errors: [],
    warnings: result.warnings,
    payRunId: payRun.id,
    status: payRun.status,
  });
}
