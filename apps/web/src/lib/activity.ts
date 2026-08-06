import type { NotificationKind } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export async function recordActivity(input: {
  summary: string;
  action: string;
  actorUserId?: string | null;
  organizationId?: string | null;
  companyId?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
  notifyUserId?: string | null;
  notificationTitle?: string;
  notificationBody?: string;
  notificationKind?: NotificationKind;
  notificationHref?: string | null;
}) {
  await writeAuditLog({
    action: input.action,
    actorUserId: input.actorUserId,
    organizationId: input.organizationId,
    companyId: input.companyId,
    entityType: input.entityType,
    entityId: input.entityId,
    metadata: input.metadata as Parameters<typeof writeAuditLog>[0]["metadata"],
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  await prisma.activityEvent.create({
    data: {
      summary: input.summary,
      action: input.action,
      actorUserId: input.actorUserId ?? undefined,
      organizationId: input.organizationId ?? undefined,
      companyId: input.companyId ?? undefined,
      entityType: input.entityType ?? undefined,
      entityId: input.entityId ?? undefined,
    },
  });

  if (input.notifyUserId && input.notificationTitle) {
    await prisma.notification.create({
      data: {
        userId: input.notifyUserId,
        organizationId: input.organizationId ?? undefined,
        companyId: input.companyId ?? undefined,
        kind: input.notificationKind ?? "GENERAL",
        title: input.notificationTitle,
        body: input.notificationBody || input.summary,
        href: input.notificationHref ?? undefined,
      },
    });
  }
}
