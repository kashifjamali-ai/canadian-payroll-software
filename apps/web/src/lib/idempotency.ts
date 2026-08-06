import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";

const IDEMPOTENCY_HEADER = "idempotency-key";
const TTL_MS = 24 * 60 * 60 * 1000;

function hashKey(userId: string, scope: string, key: string, companyId?: string | null) {
  return createHash("sha256")
    .update(`${userId}|${scope}|${companyId ?? ""}|${key}`)
    .digest("hex");
}

export function getIdempotencyKey(request: Request): string | null {
  const raw = request.headers.get(IDEMPOTENCY_HEADER)?.trim();
  if (!raw || raw.length < 8 || raw.length > 200) return null;
  return raw;
}

type IdempotencyOptions = {
  request: Request;
  userId: string;
  scope: string;
  companyId?: string | null;
  handler: () => Promise<Response>;
};

/**
 * Replay-safe wrapper for create / transition endpoints.
 * When no Idempotency-Key header is present, the handler runs normally.
 * Stored responses live in IdempotencyRecord (additive foundation table).
 */
export async function withIdempotency(options: IdempotencyOptions): Promise<Response> {
  const key = getIdempotencyKey(options.request);
  if (!key) {
    return options.handler();
  }

  const keyHash = hashKey(options.userId, options.scope, key, options.companyId);
  const existing = await prisma.idempotencyRecord.findUnique({ where: { keyHash } });
  if (existing) {
    if (existing.expiresAt.getTime() < Date.now()) {
      await prisma.idempotencyRecord.delete({ where: { id: existing.id } }).catch(() => null);
    } else {
      return new Response(JSON.stringify(existing.responseBody), {
        status: existing.responseStatus,
        headers: {
          "content-type": "application/json",
          "x-idempotent-replay": "1",
        },
      });
    }
  }

  const response = await options.handler();
  const cloned = response.clone();
  let body: unknown = null;
  try {
    body = await cloned.json();
  } catch {
    body = { ok: response.ok };
  }

  // Only persist successful or client-stable responses (not 5xx).
  if (response.status < 500) {
    await prisma.idempotencyRecord
      .create({
        data: {
          keyHash,
          userId: options.userId,
          scope: options.scope,
          companyId: options.companyId ?? null,
          responseStatus: response.status,
          responseBody: body as object,
          expiresAt: new Date(Date.now() + TTL_MS),
        },
      })
      .catch(async () => {
        // Race: another request stored the same key — return that record.
        const raced = await prisma.idempotencyRecord.findUnique({ where: { keyHash } });
        if (raced) {
          return;
        }
      });
  }

  return response;
}
