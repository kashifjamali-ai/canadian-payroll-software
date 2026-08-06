import { assertCsrf } from "@/lib/auth/csrf";
import { jsonError } from "@/lib/api";
import { getSessionFromCookies } from "@/lib/auth/session";

export async function requireCsrf(request: Request) {
  const ok = await assertCsrf(request);
  if (!ok) {
    return jsonError("Invalid CSRF token.", 403, { code: "CSRF" });
  }
  return null;
}

export async function requireApiUser() {
  const session = await getSessionFromCookies();
  if (!session?.user.emailVerifiedAt) {
    return { error: jsonError("Unauthorized", 401), session: null };
  }
  return { error: null, session };
}
