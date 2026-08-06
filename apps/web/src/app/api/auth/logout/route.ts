import { requireCsrf } from "@/lib/api-guard";
import { writeAuditLog } from "@/lib/audit";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import {
  clearMfaPendingCookie,
  clearSessionCookie,
  requestMeta,
  revokeSessionByRawToken,
} from "@/lib/auth/session";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (raw) {
    await revokeSessionByRawToken(raw);
  }

  await writeAuditLog({
    action: "auth.logout",
    ...requestMeta(request),
  });

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  clearMfaPendingCookie(response);
  return response;
}
