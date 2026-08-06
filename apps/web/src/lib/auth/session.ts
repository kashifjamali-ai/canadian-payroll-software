import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  MFA_COOKIE,
  MFA_PENDING_MINUTES,
  SESSION_COOKIE,
  SESSION_DAYS,
} from "./constants";
import { generateToken, sha256 } from "./crypto";

function sessionExpiryDate() {
  return new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
}

function mfaExpiryDate() {
  return new Date(Date.now() + MFA_PENDING_MINUTES * 60 * 1000);
}

export function setSessionCookie(response: NextResponse, rawToken: string) {
  response.cookies.set(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: sessionExpiryDate(),
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function setMfaPendingCookie(response: NextResponse, rawToken: string) {
  response.cookies.set(MFA_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: mfaExpiryDate(),
  });
}

export function clearMfaPendingCookie(response: NextResponse) {
  response.cookies.set(MFA_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function createSession(params: {
  userId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const rawToken = generateToken(32);
  const tokenHash = sha256(rawToken);
  await prisma.session.create({
    data: {
      userId: params.userId,
      tokenHash,
      expiresAt: sessionExpiryDate(),
      ipAddress: params.ipAddress ?? undefined,
      userAgent: params.userAgent ?? undefined,
    },
  });
  return rawToken;
}

export async function createMfaPendingSession(params: {
  userId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const rawToken = generateToken(32);
  const tokenHash = sha256(rawToken);
  await prisma.session.create({
    data: {
      userId: params.userId,
      tokenHash,
      expiresAt: mfaExpiryDate(),
      pendingMfaUserId: params.userId,
      ipAddress: params.ipAddress ?? undefined,
      userAgent: params.userAgent ?? undefined,
    },
  });
  return rawToken;
}

export async function revokeSessionByRawToken(rawToken: string) {
  await prisma.session.updateMany({
    where: { tokenHash: sha256(rawToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getCurrentSessionRawToken() {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value ?? null;
}

export async function revokeOtherSessions(
  userId: string,
  keepRawToken?: string | null,
) {
  const keepHash = keepRawToken ? sha256(keepRawToken) : undefined;
  await prisma.session.updateMany({
    where: {
      userId,
      revokedAt: null,
      pendingMfaUserId: null,
      ...(keepHash ? { NOT: { tokenHash: keepHash } } : {}),
    },
    data: { revokedAt: new Date() },
  });
}

export async function getSessionFromCookies() {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  return getSessionByRawToken(raw);
}

export async function getSessionByRawToken(rawToken: string) {
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(rawToken) },
    include: {
      user: {
        include: {
          companyMemberships: {
            include: {
              company: {
                include: { organization: true },
              },
            },
          },
          memberships: {
            include: { organization: true },
          },
          activeCompany: {
            include: { organization: true },
          },
          activeOrganization: true,
        },
      },
    },
  });

  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    return null;
  }

  if (session.pendingMfaUserId) {
    return null;
  }

  return session;
}

export async function getMfaPendingSession(request?: NextRequest) {
  const raw = request
    ? request.cookies.get(MFA_COOKIE)?.value
    : (await cookies()).get(MFA_COOKIE)?.value;
  if (!raw) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(raw) },
    include: { user: true },
  });

  if (
    !session ||
    session.revokedAt ||
    session.expiresAt < new Date() ||
    !session.pendingMfaUserId
  ) {
    return null;
  }

  return { session, rawToken: raw };
}

export function requestMeta(request: Request) {
  const ipAddress =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    null;
  const userAgent = request.headers.get("user-agent");
  return { ipAddress, userAgent };
}
