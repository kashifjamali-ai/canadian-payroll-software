import { randomUUID } from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const SENSITIVE_KEY = /(sin|bank|account|password|token|mfa|secret|ciphertext)/i;

/** Strip obviously sensitive keys from audit metadata. */
export function sanitizeAuditMetadata(
  metadata?: Prisma.InputJsonValue | null,
): Prisma.InputJsonValue | undefined {
  if (metadata == null) return undefined;
  if (typeof metadata !== "object" || Array.isArray(metadata)) {
    return metadata;
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata as Record<string, unknown>)) {
    if (SENSITIVE_KEY.test(key)) {
      out[key] = "[redacted]";
      continue;
    }
    out[key] = value;
  }
  return out as Prisma.InputJsonValue;
}

type AuditInput = {
  action: string;
  actorUserId?: string | null;
  organizationId?: string | null;
  companyId?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  correlationId?: string | null;
  reason?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export function newCorrelationId(): string {
  return randomUUID();
}

export function correlationIdFromRequest(request: Request): string {
  return request.headers.get("x-correlation-id")?.trim() || newCorrelationId();
}

export async function writeAuditLog(input: AuditInput) {
  await prisma.auditLog.create({
    data: {
      action: input.action,
      actorUserId: input.actorUserId ?? undefined,
      organizationId: input.organizationId ?? undefined,
      companyId: input.companyId ?? undefined,
      entityType: input.entityType ?? undefined,
      entityId: input.entityId ?? undefined,
      correlationId: input.correlationId ?? undefined,
      reason: input.reason ?? undefined,
      metadata: sanitizeAuditMetadata(input.metadata),
      ipAddress: input.ipAddress ?? undefined,
      userAgent: input.userAgent ?? undefined,
    },
  });
}
