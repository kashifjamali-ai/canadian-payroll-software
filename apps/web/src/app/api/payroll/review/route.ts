import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { withIdempotency } from "@/lib/idempotency";
import {
  approvePayRun,
  getOrCreateCurrentPayRun,
  serializePayRunContext,
  serializePayrollItem,
  submitForReview,
} from "@/lib/payroll/workflow";
import { collectReviewWarnings } from "@/lib/payroll/warnings";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const viewError = requirePermission(ctx!, "payroll.view");
  if (viewError) return viewError;

  const { payRun } = await getOrCreateCurrentPayRun(ctx!.activeCompany.id);
  const items = await prisma.payrollItem.findMany({
    where: { payRunId: payRun.id },
    include: {
      employee: { include: { banking: true } },
    },
    orderBy: { employee: { lastName: "asc" } },
  });

  const warnings = await collectReviewWarnings(payRun.id, ctx!.activeCompany.id);

  return jsonOk({
    payRun: serializePayRunContext(payRun),
    items: items.map((item) => ({
      ...serializePayrollItem(item),
      paymentMethod:
        item.employee.paymentMethod ?? item.employee.banking?.paymentMethod ?? null,
    })),
    warnings,
    deductionsPending: true,
    employerCostPending: true,
  });
}

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const companyId = ctx!.activeCompany.id;
  const body = await request.json().catch(() => ({}));
  const action = (body as { action?: string; expectedVersion?: number }).action ?? "submit";
  const expectedVersion = (body as { expectedVersion?: number }).expectedVersion;

  if (action === "approve") {
    const approveError = requirePermission(ctx!, "payroll.approve");
    if (approveError) return approveError;
  } else {
    const enterError = requirePermission(ctx!, "payroll.enter");
    if (enterError) return enterError;
  }

  return withIdempotency({
    request,
    userId: ctx!.user.id,
    scope: `payroll.review.${action}`,
    companyId,
    handler: async () => {
      const { payRun } = await getOrCreateCurrentPayRun(companyId);

      if (action === "approve") {
        const result = await approvePayRun(payRun.id, companyId, {
          approvedByUserId: ctx!.user.id,
          expectedVersion,
        });
        if (result && "conflict" in result && result.conflict) {
          return jsonError("Payroll was updated by another session. Reload and try again.", 409);
        }
        if (!result || !("payRun" in result) || !result.payRun) {
          return jsonError("Pay run is not ready for approval.", 400);
        }

        await recordActivity({
          summary: `Payroll ${result.payrollNumber} approved and locked`,
          action: "payroll.completed",
          actorUserId: ctx!.user.id,
          organizationId: ctx!.organization?.id,
          companyId,
          entityType: "PayRun",
          entityId: payRun.id,
          ...requestMeta(request),
        });

        return jsonOk({
          payRun: serializePayRunContext({
            ...result.payRun,
            payPeriod: payRun.payPeriod,
          }),
          totalGross: result.totalGross,
          payrollNumber: result.payrollNumber,
          redirectTo: "/payroll/complete",
        });
      }

      const review = await submitForReview(payRun.id, companyId);
      if (!review.ok) {
        return jsonError(review.errors[0]?.message ?? "Validation failed.", 400, {
          errors: review.errors,
          warnings: review.warnings,
        });
      }

      return jsonOk({
        payRun: serializePayRunContext(review.payRun),
        warnings: review.warnings,
      });
    },
  });
}
