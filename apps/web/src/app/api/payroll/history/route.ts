import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { writeAuditLog } from "@/lib/audit";
import { requestMeta } from "@/lib/auth/session";
import { toDomainPayRunStatus } from "@/lib/payroll/status";
import {
  deleteOpenPayRun,
  reopenPayRunToDraft,
  serializePayRunContext,
  voidAndReversePayRun,
} from "@/lib/payroll/workflow";
import { prisma } from "@/lib/prisma";

const postSchema = z.object({
  action: z.enum(["reopen", "void", "delete"]),
  payRunId: z.string().trim().min(1),
  reason: z.string().trim().max(2000).optional(),
});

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
      status: {
        in: [
          "APPROVED",
          "PROCESSING",
          "FINALIZED",
          "PAID",
          "REVIEW",
          "VOID",
          "REVERSED",
          "DRAFT",
          "HOURS_ENTRY",
          "PREVIEW",
        ],
      },
      ...(employeeId
        ? {
            items: {
              some: { employeeId },
            },
          }
        : {}),
    },
    include: {
      payPeriod: true,
      reversesPayRun: { select: { id: true, payrollNumber: true } },
      reversedByPayRun: { select: { id: true, payrollNumber: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 40,
  });

  return jsonOk({
    runs: history.map((run) => {
      const domain = toDomainPayRunStatus(run.status);
      const canVoid =
        (domain.status === "COMPLETED" || domain.status === "APPROVED") &&
        !run.reversedByPayRun &&
        !run.reversesPayRunId;
      const canDelete =
        domain.status === "DRAFT" ||
        domain.status === "ENTER_PAY" ||
        domain.status === "REVIEW";
      return {
        ...serializePayRunContext(run),
        canReopen: domain.status === "REVIEW",
        canClone: false,
        canAdjust: false,
        canReverse: canVoid,
        canVoid,
        canDelete,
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

  const body = await request.json().catch(() => null);
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid payroll history action.");

  const companyId = ctx!.activeCompany.id;
  const { action, payRunId, reason } = parsed.data;
  const meta = requestMeta(request);

  if (action === "reopen") {
    const enterError = requirePermission(ctx!, "payroll.enter");
    if (enterError) return enterError;
    const reopened = await reopenPayRunToDraft(payRunId, companyId);
    if (!reopened) return jsonError("Cannot reopen this pay run.", 400);
    return jsonOk({
      payRun: serializePayRunContext(reopened),
      redirectTo: "/payroll",
    });
  }

  if (action === "delete") {
    const enterError = requirePermission(ctx!, "payroll.enter");
    if (enterError) return enterError;
    const deleted = await deleteOpenPayRun(payRunId, companyId);
    if (!deleted.ok) return jsonError(deleted.error, 400);
    await recordActivity({
      summary: "Draft payroll deleted",
      action: "payroll.deleted",
      actorUserId: ctx!.user.id,
      organizationId: ctx!.organization?.id,
      companyId,
      entityType: "PayRun",
      entityId: payRunId,
      ...meta,
    });
    await writeAuditLog({
      action: "payroll.deleted",
      actorUserId: ctx!.user.id,
      organizationId: ctx!.organization?.id,
      companyId,
      entityType: "PayRun",
      entityId: payRunId,
      reason: "Draft/open payroll deleted before approval",
      ...meta,
    });
    return jsonOk({ deleted: true });
  }

  if (action === "void") {
    const approveError = requirePermission(ctx!, "payroll.approve");
    if (approveError) return approveError;
    const voided = await voidAndReversePayRun(payRunId, companyId, {
      reason: reason || "",
      actorUserId: ctx!.user.id,
    });
    if (!voided.ok) return jsonError(voided.error, 400);

    const originalNumber = voided.original.payrollNumber || payRunId;
    const reversalNumber = voided.reversal.payrollNumber || voided.reversal.id;

    await recordActivity({
      summary: `Payroll ${originalNumber} voided; reversal ${reversalNumber} created`,
      action: "payroll.voided",
      actorUserId: ctx!.user.id,
      organizationId: ctx!.organization?.id,
      companyId,
      entityType: "PayRun",
      entityId: payRunId,
      ...meta,
    });
    await writeAuditLog({
      action: "payroll.voided",
      actorUserId: ctx!.user.id,
      organizationId: ctx!.organization?.id,
      companyId,
      entityType: "PayRun",
      entityId: payRunId,
      reason: reason || "",
      metadata: {
        originalPayRunId: voided.original.id,
        reversalPayRunId: voided.reversal.id,
        originalPayrollNumber: originalNumber,
        reversalPayrollNumber: reversalNumber,
      },
      ...meta,
    });
    await writeAuditLog({
      action: "payroll.reversed",
      actorUserId: ctx!.user.id,
      organizationId: ctx!.organization?.id,
      companyId,
      entityType: "PayRun",
      entityId: voided.reversal.id,
      reason: reason || "",
      metadata: {
        originalPayRunId: voided.original.id,
        reversalPayRunId: voided.reversal.id,
        originalPayrollNumber: originalNumber,
        reversalPayrollNumber: reversalNumber,
      },
      ...meta,
    });

    return jsonOk({
      original: serializePayRunContext({
        ...voided.original,
        reversedByPayRun: {
          id: voided.reversal.id,
          payrollNumber: voided.reversal.payrollNumber,
        },
      }),
      reversal: serializePayRunContext({
        ...voided.reversal,
        reversesPayRun: {
          id: voided.original.id,
          payrollNumber: voided.original.payrollNumber,
        },
      }),
    });
  }

  return jsonError("Unknown action.", 400);
}
