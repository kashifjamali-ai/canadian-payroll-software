import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { formatSinDisplay } from "@/lib/canada/sin";
import { decryptSin } from "@/lib/canada/sin-crypto";
import { requestMeta } from "@/lib/auth/session";
import {
  assertSensitiveRevealAccess,
  logSensitiveAccess,
} from "@/lib/employees/sensitive-access";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

const bodySchema = z.object({
  password: z.string().optional(),
});

export async function POST(request: Request, context: RouteContext) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { id } = await context.params;
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const permError = requirePermission(ctx!, "employee.sin.reveal");
  if (permError) return permError;

  const employee = await prisma.employee.findFirst({
    where: { id, companyId: ctx!.activeCompany.id },
  });
  if (!employee) return jsonError("Employee not found.", 404);
  if (!employee.sinCiphertext) return jsonError("SIN not on file.", 404);

  const body = await request.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid request.");

  const access = await assertSensitiveRevealAccess(
    ctx!.user.id,
    ctx!.activeMembership?.role,
    parsed.data.password,
  );
  if (!access.ok) return jsonError(access.error, 403);

  const meta = requestMeta(request);
  await logSensitiveAccess({
    employeeId: id,
    companyId: ctx!.activeCompany.id,
    actorUserId: ctx!.user.id,
    field: "SIN",
    organizationId: ctx!.organization?.id,
    ...meta,
  });

  const digits = decryptSin(employee.sinCiphertext);
  return jsonOk({ sin: formatSinDisplay(digits) });
}
