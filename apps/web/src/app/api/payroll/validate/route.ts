import { z } from "zod";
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

const bodySchema = z
  .object({
    employeeIds: z.array(z.string()).optional(),
  })
  .optional();

/** Internal validation on save/review — not a customer workflow step. */
export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const raw = await request.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(raw);
  const employeeIds = parsed.success ? parsed.data?.employeeIds : undefined;

  const companyId = ctx!.activeCompany.id;
  const { payRun } = await getOrCreateCurrentPayRun(companyId);
  const result = await validatePayRunInternal(payRun.id, companyId, { employeeIds });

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
      scoped: Boolean(employeeIds?.length),
    });
  }

  await recordActivity({
    summary: employeeIds?.length
      ? `Payroll validated for ${employeeIds.length} selected employee(s)`
      : `Payroll validated for ${payRun.payPeriod.label}`,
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
    scoped: Boolean(employeeIds?.length),
  });
}
