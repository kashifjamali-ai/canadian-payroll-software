import {
  DEFAULT_INTERFACE_LOCALE,
  MVP_DOCUMENT_LOCALE,
} from "@wagehub/i18n";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function parseDatabaseMeta(databaseUrl: string | undefined) {
  if (!databaseUrl) {
    return {
      host: null,
      port: null,
      databaseName: null,
    };
  }

  try {
    const url = new URL(databaseUrl);
    return {
      host: url.hostname || null,
      port: url.port || null,
      databaseName: url.pathname.replace(/^\//, "").split("?")[0] || null,
    };
  } catch {
    return {
      host: null,
      port: null,
      databaseName: null,
    };
  }
}

export async function GET() {
  const started = Date.now();
  const dbMeta = parseDatabaseMeta(process.env.DATABASE_URL);

  let databaseStatus: "healthy" | "unhealthy" = "unhealthy";
  let databaseMessage = "Database connection failed";
  let latencyMs: number | null = null;

  try {
    await prisma.$queryRaw`SELECT 1`;
    latencyMs = Date.now() - started;
    databaseStatus = "healthy";
    databaseMessage = "Connected";
  } catch (error) {
    latencyMs = Date.now() - started;
    databaseMessage =
      error instanceof Error ? error.message : "Unknown database error";
  }

  const applicationStatus = "healthy";
  const overall =
    applicationStatus === "healthy" && databaseStatus === "healthy"
      ? "healthy"
      : "degraded";

  return NextResponse.json({
    status: overall,
    application: {
      status: applicationStatus,
      name: "WageHub",
      company: "FigureTax",
    },
    database: {
      status: databaseStatus,
      message: databaseMessage,
      connected: databaseStatus === "healthy",
      latencyMs,
      host: dbMeta.host,
      port: dbMeta.port,
      databaseName: dbMeta.databaseName,
    },
    environment: {
      nodeEnv: process.env.NODE_ENV ?? "development",
      defaultInterfaceLocale: DEFAULT_INTERFACE_LOCALE,
      documentLocale: MVP_DOCUMENT_LOCALE,
    },
    secretsDisplayed: false,
  });
}
