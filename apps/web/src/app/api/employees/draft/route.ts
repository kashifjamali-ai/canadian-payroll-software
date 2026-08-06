import { EmployeeStatus } from "@prisma/client";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { recordActivity } from "@/lib/activity";
import { requestMeta } from "@/lib/auth/session";
import { findResumableEmptyDraft } from "@/lib/employees/drafts";
import { nextEmployeeNumber } from "@/lib/employees/number";
import { serializeEmployeeWizardResume } from "@/lib/employees/serialize";
import { withIdempotency } from "@/lib/idempotency";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);

  const permError = requirePermission(ctx!, "employee.manage");
  if (permError) return permError;

  const companyId = ctx!.activeCompany.id;

  return withIdempotency({
    request,
    userId: ctx!.user.id,
    scope: "employee.draft",
    companyId,
    handler: async () => {
      const existing = await findResumableEmptyDraft(companyId);
      if (existing) {
        return jsonOk({
          employee: serializeEmployeeWizardResume(existing),
          resumed: true,
        });
      }

      const employeeNumber = await nextEmployeeNumber(companyId);
      const employee = await prisma.employee.create({
        data: {
          companyId,
          employeeNumber,
          firstName: "Draft",
          lastName: "Employee",
          status: EmployeeStatus.DRAFT,
          isDraft: true,
          wizardStep: 1,
        },
        include: {
          employments: true,
          earningComponents: true,
          banking: true,
          taxProfile: true,
          documents: true,
          notes: true,
        },
      });

      await recordActivity({
        summary: `Employee draft started (${employeeNumber})`,
        action: "employee.draft_created",
        actorUserId: ctx!.user.id,
        organizationId: ctx!.organization?.id,
        companyId,
        entityType: "Employee",
        entityId: employee.id,
        ...requestMeta(request),
      });

      return jsonOk({
        employee: serializeEmployeeWizardResume(employee),
        resumed: false,
      });
    },
  });
}
