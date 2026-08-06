import { CompanyRole } from "@prisma/client";
import { recordActivity } from "@/lib/activity";
import { verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/prisma";

export async function assertSensitiveRevealAccess(
  userId: string,
  companyRole: CompanyRole | null | undefined,
  password?: string | null,
) {
  if (companyRole === CompanyRole.COMPANY_ADMIN) {
    return { ok: true as const };
  }
  if (!password) {
    return { ok: false as const, error: "Password required to reveal sensitive data." };
  }
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { ok: false as const, error: "Invalid password." };
  }
  return { ok: true as const };
}

export async function logSensitiveAccess(input: {
  employeeId: string;
  companyId: string;
  actorUserId: string;
  field: "SIN" | "BANK_ACCOUNT";
  organizationId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  await prisma.sensitiveFieldAccessLog.create({
    data: {
      employeeId: input.employeeId,
      companyId: input.companyId,
      actorUserId: input.actorUserId,
      field: input.field,
      action: "REVEAL",
    },
  });

  await recordActivity({
    summary: `Sensitive ${input.field} revealed for employee`,
    action: `employee.reveal_${input.field.toLowerCase()}`,
    actorUserId: input.actorUserId,
    organizationId: input.organizationId ?? undefined,
    companyId: input.companyId,
    entityType: "Employee",
    entityId: input.employeeId,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });
}
