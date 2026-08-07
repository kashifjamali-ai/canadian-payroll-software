import { z } from "zod";
import { requireCsrf } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { getApiTenant, requirePermission } from "@/lib/api-tenant";
import { mockStatutoryPreview } from "@/lib/payroll/mock-calc";
import { prisma } from "@/lib/prisma";
import {
  CUSTOM_REPORT_BASE_TYPES,
  sanitizeColumns,
  type CustomReportScope,
} from "@/lib/reports/custom-report";

const saveSchema = z.object({
  name: z.string().trim().min(1).max(120),
  baseReportType: z.enum(CUSTOM_REPORT_BASE_TYPES),
  scope: z
    .object({
      dateFrom: z.string().datetime().optional().nullable(),
      dateTo: z.string().datetime().optional().nullable(),
      payGroupId: z.string().trim().min(1).optional().nullable(),
      employeeIds: z.array(z.string().trim().min(1)).optional(),
      payRunId: z.string().trim().min(1).optional().nullable(),
    })
    .default({}),
  columns: z.array(z.string()).min(1),
});

const runSchema = z.object({
  baseReportType: z.enum(CUSTOM_REPORT_BASE_TYPES),
  scope: z
    .object({
      dateFrom: z.string().datetime().optional().nullable(),
      dateTo: z.string().datetime().optional().nullable(),
      payGroupId: z.string().trim().min(1).optional().nullable(),
      employeeIds: z.array(z.string().trim().min(1)).optional(),
      payRunId: z.string().trim().min(1).optional().nullable(),
    })
    .default({}),
  columns: z.array(z.string()).min(1),
  savedReportId: z.string().trim().min(1).optional(),
});

async function buildRows(
  companyId: string,
  baseReportType: string,
  scope: CustomReportScope,
  columns: string[],
) {
  if (baseReportType === "PD7A" || baseReportType === "VACATION") {
    return {
      estimateOnly: true,
      rows: [] as Record<string, unknown>[],
      message:
        baseReportType === "VACATION"
          ? "Vacation report columns are reserved; use the dedicated Vacation report when available."
          : "PD7A custom views reuse the remittance estimate endpoint.",
    };
  }

  const payRunWhere: Record<string, unknown> = {
    companyId,
    status: { in: ["APPROVED", "PROCESSING", "FINALIZED", "PAID", "REVIEW", "HOURS_ENTRY"] },
  };
  if (scope.payRunId) payRunWhere.id = scope.payRunId;
  if (scope.dateFrom || scope.dateTo) {
    payRunWhere.payPeriod = {
      ...(scope.dateFrom ? { payDate: { gte: new Date(scope.dateFrom) } } : {}),
      ...(scope.dateTo
        ? {
            payDate: {
              ...(scope.dateFrom ? { gte: new Date(scope.dateFrom) } : {}),
              lte: new Date(scope.dateTo),
            },
          }
        : {}),
    };
  }

  const runs = await prisma.payRun.findMany({
    where: payRunWhere,
    include: {
      payPeriod: true,
      items: {
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeNumber: true,
              payType: true,
              provinceCode: true,
              status: true,
              payGroupId: true,
              payGroup: { select: { name: true } },
            },
          },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: baseReportType === "PAY_PERIOD" ? 1 : 40,
  });

  const employeeFilter = new Set(scope.employeeIds || []);
  const rows: Record<string, unknown>[] = [];

  for (const run of runs) {
    for (const item of run.items) {
      if (scope.payGroupId && item.employee.payGroupId !== scope.payGroupId) continue;
      if (employeeFilter.size && !employeeFilter.has(item.employeeId)) continue;
      const gross = Number(item.grossPreview || 0);
      const statutory = mockStatutoryPreview(gross);
      const source: Record<string, unknown> = {
        payRunId: run.id,
        periodLabel: run.payPeriod.label,
        payDate: run.payPeriod.payDate.toISOString(),
        employeeNumber: item.employee.employeeNumber,
        employeeName: `${item.employee.firstName} ${item.employee.lastName}`.trim(),
        payGroup: item.employee.payGroup?.name || "—",
        payType: item.employee.payType,
        province: item.employee.provinceCode || "—",
        status: item.employee.status,
        gross: statutory.grossPay,
        regularHours: item.regularHours != null ? Number(item.regularHours) : null,
        overtimeHours: item.overtimeHours != null ? Number(item.overtimeHours) : null,
        salary: item.salaryPeriodAmount != null ? Number(item.salaryPeriodAmount) : null,
        commission: item.commissionAmount != null ? Number(item.commissionAmount) : null,
        bonus: item.bonusAmount != null ? Number(item.bonusAmount) : null,
        vacationPay: item.vacationPayout != null ? Number(item.vacationPayout) : null,
        cpp: statutory.cpp,
        ei: statutory.ei,
        tax: statutory.tax,
        otherDeductions: Number(item.deductionAmount || 0),
        net: Math.max(0, statutory.netPay - Number(item.deductionAmount || 0)),
      };
      const row: Record<string, unknown> = {};
      for (const col of columns) {
        if (col in source) row[col] = source[col];
      }
      if (baseReportType !== "DETAIL_BY_EMPLOYEE") {
        row.periodLabel = source.periodLabel;
        row.payDate = source.payDate;
      }
      rows.push(row);
    }
  }

  if (baseReportType === "SUMMARY_BY_DATE") {
    const byDate = new Map<string, Record<string, unknown>>();
    for (const row of rows) {
      const key = String(row.payDate || "unknown");
      const existing = byDate.get(key) || {
        payDate: row.payDate,
        periodLabel: row.periodLabel,
        gross: 0,
        cpp: 0,
        ei: 0,
        tax: 0,
        otherDeductions: 0,
        net: 0,
        employeeCount: 0,
      };
      existing.gross = Number(existing.gross) + Number(row.gross || 0);
      existing.cpp = Number(existing.cpp) + Number(row.cpp || 0);
      existing.ei = Number(existing.ei) + Number(row.ei || 0);
      existing.tax = Number(existing.tax) + Number(row.tax || 0);
      existing.otherDeductions =
        Number(existing.otherDeductions) + Number(row.otherDeductions || 0);
      existing.net = Number(existing.net) + Number(row.net || 0);
      existing.employeeCount = Number(existing.employeeCount) + 1;
      byDate.set(key, existing);
    }
    return { estimateOnly: true, rows: [...byDate.values()] };
  }

  return { estimateOnly: true, rows };
}

export async function GET() {
  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const customError = requirePermission(ctx!, "reports.custom");
  if (customError) return customError;

  const reports = await prisma.savedCustomReport.findMany({
    where: { companyId: ctx!.activeCompany.id },
    orderBy: { updatedAt: "desc" },
  });

  return jsonOk({
    reports: reports.map((r) => ({
      id: r.id,
      name: r.name,
      baseReportType: r.baseReportType,
      scope: r.scopeJson,
      columns: r.columnsJson,
      updatedAt: r.updatedAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, ctx } = await getApiTenant();
  if (error) return error;
  if (!ctx!.activeCompany) return jsonError("No active company.", 404);
  const customError = requirePermission(ctx!, "reports.custom");
  if (customError) return customError;

  const body = await request.json().catch(() => null);
  const action = body?.action === "run" ? "run" : "save";

  if (action === "save") {
    const parsed = saveSchema.safeParse(body);
    if (!parsed.success) return jsonError("Invalid custom report definition.");
    const columns = sanitizeColumns(parsed.data.columns);
    if (!columns.length) return jsonError("Select at least one approved column.");

    const companyId = ctx!.activeCompany.id;
    if (parsed.data.scope.payGroupId) {
      const owned = await prisma.payGroup.findFirst({
        where: { id: parsed.data.scope.payGroupId, companyId },
        select: { id: true },
      });
      if (!owned) return jsonError("Invalid pay group.");
    }

    const saved = await prisma.savedCustomReport.upsert({
      where: {
        companyId_name: { companyId, name: parsed.data.name },
      },
      create: {
        companyId,
        createdByUserId: ctx!.user.id,
        name: parsed.data.name,
        baseReportType: parsed.data.baseReportType,
        scopeJson: parsed.data.scope,
        columnsJson: columns,
      },
      update: {
        baseReportType: parsed.data.baseReportType,
        scopeJson: parsed.data.scope,
        columnsJson: columns,
      },
    });

    return jsonOk({
      report: {
        id: saved.id,
        name: saved.name,
        baseReportType: saved.baseReportType,
        scope: saved.scopeJson,
        columns: saved.columnsJson,
      },
    });
  }

  const parsed = runSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid custom report run request.");
  const columns = sanitizeColumns(parsed.data.columns);
  if (!columns.length) return jsonError("Select at least one approved column.");

  const result = await buildRows(
    ctx!.activeCompany.id,
    parsed.data.baseReportType,
    parsed.data.scope,
    columns,
  );

  return jsonOk({
    result: {
      baseReportType: parsed.data.baseReportType,
      columns,
      ...result,
    },
  });
}
