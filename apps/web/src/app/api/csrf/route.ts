import { NextResponse } from "next/server";
import { CSRF_COOKIE, ensureCsrfToken } from "@/lib/auth/csrf";
import { generateToken } from "@/lib/auth/crypto";

export async function GET() {
  const token = await ensureCsrfToken().catch(async () => {
    // Fallback when cookie jar cannot mutate in this context.
    return generateToken(24);
  });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(CSRF_COOKIE, token, {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  return response;
}
