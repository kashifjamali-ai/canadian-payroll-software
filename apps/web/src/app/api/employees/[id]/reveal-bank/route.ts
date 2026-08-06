import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { decryptBankAccount } from "@/lib/canada/banking";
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
  const permError = requirePermission(ctx!, "employee.bank.reveal");
  if (permError) return permError;

  const employee = await prisma.employee.findFirst({
    where: { id, companyId: ctx!.activeCompany.id },
    include: { banking: true },
  });
  if (!employee) return jsonError("Employee not found.", 404);
  if (!employee.banking?.accountCiphertext) {
    return jsonError("Bank account not on file.", 404);
  }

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
    field: "BANK_ACCOUNT",
    organizationId: ctx!.organization?.id,
    ...meta,
  });

  const accountNumber = decryptBankAccount(employee.banking.accountCiphertext);
  return jsonOk({ accountNumber });
}
