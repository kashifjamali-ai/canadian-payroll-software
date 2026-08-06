import { cookies } from "next/headers";
import { generateToken } from "./crypto";

export const CSRF_COOKIE = "wagehub_csrf";
export const CSRF_HEADER = "x-csrf-token";

export async function ensureCsrfToken() {
  const jar = await cookies();
  const existing = jar.get(CSRF_COOKIE)?.value;
  if (existing) return existing;
  const token = generateToken(24);
  jar.set(CSRF_COOKIE, token, {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  return token;
}

export async function assertCsrf(request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const jar = await cookies();
  const cookieToken = jar.get(CSRF_COOKIE)?.value;
  const headerToken = request.headers.get(CSRF_HEADER);
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return false;
  }
  return true;
}
