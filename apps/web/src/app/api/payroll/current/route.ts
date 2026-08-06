import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import {
  getOrCreateCurrentPayRun,
  serializePayRunContext,
  customerStepFromStatus,
} from "@/lib/payroll/workflow";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const { payPeriod, payRun } = await getOrCreateCurrentPayRun(ctx!.activeCompany.id);

  return jsonOk({
    payPeriod: {
      id: payPeriod.id,
      label: payPeriod.label,
      startDate: payPeriod.startDate.toISOString(),
      endDate: payPeriod.endDate.toISOString(),
      payDate: payPeriod.payDate.toISOString(),
      status: payPeriod.status,
    },
    payRun: serializePayRunContext({ ...payRun, payPeriod }),
    step: customerStepFromStatus(payRun.status),
  });
}

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const { payPeriod, payRun } = await getOrCreateCurrentPayRun(ctx!.activeCompany.id);

  await recordActivity({
    summary: `Pay period ensured: ${payPeriod.label}`,
    action: "payroll.period_ensured",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId: ctx!.activeCompany.id,
    entityType: "PayRun",
    entityId: payRun.id,
    ...requestMeta(request),
  });

  return jsonOk({
    payPeriod: {
      id: payPeriod.id,
      label: payPeriod.label,
      startDate: payPeriod.startDate.toISOString(),
      endDate: payPeriod.endDate.toISOString(),
      payDate: payPeriod.payDate.toISOString(),
    },
    payRun: serializePayRunContext({ ...payRun, payPeriod }),
  });
}
