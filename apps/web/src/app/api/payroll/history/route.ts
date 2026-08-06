import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { toDomainPayRunStatus } from "@/lib/payroll/status";
import {
  reopenPayRunToDraft,
  serializePayRunContext,
} from "@/lib/payroll/workflow";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "payroll.view");
  if (viewError) return viewError;

  const companyId = ctx!.activeCompany.id;
  const employeeId = new URL(request.url).searchParams.get("employeeId")?.trim() || null;

  const history = await prisma.payRun.findMany({
    where: {
      companyId,
      status: { in: ["APPROVED", "PROCESSING", "FINALIZED", "PAID", "REVIEW"] },
      ...(employeeId
        ? {
            items: {
              some: { employeeId },
            },
          }
        : {}),
    },
    include: { payPeriod: true },
    orderBy: { updatedAt: "desc" },
    take: 20,
  });

  return jsonOk({
    runs: history.map((run) => {
      const domain = toDomainPayRunStatus(run.status);
      return {
        ...serializePayRunContext(run),
        canReopen: domain.status === "REVIEW",
        // Clone/adjust foundations land in Stage C/F — do not advertise inactive actions.
        canClone: false,
        canAdjust: false,
        canReverse: false,
        canVoid: false,
      };
    }),
  });
}

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const body = await request.json().catch(() => ({}));
  const payRunId = (body as { payRunId?: string }).payRunId;
  const action = (body as { action?: string }).action;

  if (action === "reopen" && payRunId) {
    const reopened = await reopenPayRunToDraft(payRunId, ctx!.activeCompany.id);
    if (!reopened) return jsonError("Cannot reopen this pay run.", 400);
    return jsonOk({
      payRun: serializePayRunContext(reopened),
      redirectTo: "/payroll/enter",
    });
  }

  return jsonError("Unknown action.", 400);
}
