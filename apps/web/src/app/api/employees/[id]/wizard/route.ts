import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import {
  loadEmployeeHistorySnapshot,
  recordEmployeeFieldChanges,
} from "@/lib/employees/field-history";
import { serializeEmployeeWizardResume } from "@/lib/employees/serialize";
import { applyWizardStep, WIZARD_STEPS, type WizardStepName } from "@/lib/employees/wizard";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  step: z.enum(WIZARD_STEPS),
  payload: z.record(z.string(), z.unknown()),
});

export async function PATCH(request: Request, context: RouteContext) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { id } = await context.params;
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const existing = await prisma.employee.findFirst({
    where: { id, companyId: ctx!.activeCompany.id },
  });
  if (!existing) return jsonError("Employee not found.", 404);

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid wizard data.");

  const beforeSnapshot = await loadEmployeeHistorySnapshot(id);
  const result = await applyWizardStep(
    id,
    parsed.data.step as WizardStepName,
    parsed.data.payload,
  );
  if (!result.ok) return jsonError(result.error);

  const updated = await prisma.employee.findFirst({
    where: { id },
    include: {
      employments: { orderBy: { effectiveFrom: "desc" } },
      earningComponents: { orderBy: { sortOrder: "asc" } },
      banking: true,
      taxProfile: true,
      documents: { orderBy: { uploadedAt: "desc" } },
      notes: { orderBy: { createdAt: "desc" } },
    },
  });

  if (beforeSnapshot && updated) {
    await recordEmployeeFieldChanges({
      companyId: ctx!.activeCompany.id,
      employeeId: id,
      actorUserId: ctx!.user.id,
      before: beforeSnapshot,
      after: await loadEmployeeHistorySnapshot(id).then((s) => s || beforeSnapshot),
    });
  }

  await recordActivity({
    summary: `Employee wizard step saved: ${parsed.data.step}`,
    action: "employee.wizard_step",
    actorUserId: ctx!.user.id,
    organizationId: ctx!.organization?.id,
    companyId: ctx!.activeCompany.id,
    entityType: "Employee",
    entityId: id,
    ...requestMeta(request),
  });

  return jsonOk({
    employee: serializeEmployeeWizardResume(updated!),
    wizardStep: result.wizardStep,
  });
}
