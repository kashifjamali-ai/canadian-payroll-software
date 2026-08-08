import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { writeAuditLog } from "@/lib/audit";
import { requestMeta } from "@/lib/auth/session";
import { isEditablePayRunStatus } from "@/lib/payroll/status";
import {
  getOrCreateCurrentPayRun,
  serializePayRunContext,
  validatePeriodOverlap,
} from "@/lib/payroll/workflow";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  payDate: z.string().datetime(),
  label: z.string().trim().max(80).optional(),
});

export async function PATCH(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid period dates.");

  const startDate = new Date(parsed.data.startDate);
  const endDate = new Date(parsed.data.endDate);
  const payDate = new Date(parsed.data.payDate);

  if (endDate <= startDate) {
    return jsonError("End date must be after start date.");
  }

  const companyId = ctx!.activeCompany.id;
  const periodPerm = requirePermission(ctx!, "payroll.period.edit");
  if (periodPerm) return periodPerm;

  const { payPeriod, payRun } = await getOrCreateCurrentPayRun(companyId);

  if (!isEditablePayRunStatus(payRun.status)) {
    return jsonError("Pay period dates are locked for this payroll.", 400);
  }

  const noOverlap = await validatePeriodOverlap(
    companyId,
    payPeriod.id,
    startDate,
    endDate,
  );
  if (!noOverlap) {
    return jsonError("Pay period dates overlap with an existing period.");
  }

  // Paying before period end is allowed (advance pay) — warn only.
  const warnings: string[] = [];
  if (payDate < endDate) {
    warnings.push("Payment date is before the period end date.");
  }

  await prisma.payPeriod.update({
    where: { id: payPeriod.id },
    data: {
      startDate,
      endDate,
      payDate,
      label: parsed.data.label ?? payPeriod.label,
    },
  });

  const meta = requestMeta(request);
  await writeAuditLog({
    action: "payroll.period_updated",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId,
    entityType: "PayPeriod",
    entityId: payPeriod.id,
    metadata: {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      payDate: payDate.toISOString(),
      warnings,
    },
    ...meta,
  });

  const refreshed = await prisma.payRun.findFirst({
    where: { id: payRun.id },
    include: { payPeriod: true },
  });

  return jsonOk({
    payRun: serializePayRunContext(refreshed!),
    warnings,
  });
}
