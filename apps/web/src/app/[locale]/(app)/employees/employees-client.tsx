"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState, type RefObject } from "react";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { Popover } from "@/components/ui/popover";
import { apiFetch } from "@/lib/auth/fetch";
import { commissionRateAsPercentPoints } from "@/lib/payroll/commission";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge, toneForEmployeeStatus } from "@/components/shell/status-badge";

type MissingItem = { code: string; labelKey: string; fixHref: string };

type Employee = {
  id: string;
  employeeNumber: string;
  name: string;
  firstName: string;
  lastName: string;
  status: string;
  isDraft: boolean;
  positionTitle: string | null;
  department: string | null;
  employmentType: string;
  payType: string;
  hourlyRate: number | null;
  salaryAmount: number | null;
  commissionRate: number | null;
  perMileRate: number | null;
  lastPayrollDate: string | null;
  hireDate: string | null;
  payrollActive: boolean;
  payGroupId?: string | null;
  payGroupName?: string | null;
  missingChecklist?: MissingItem[];
};

function formatRate(emp: Employee, locale: string) {
  if (emp.payType === "SALARY" && emp.salaryAmount != null) {
    return new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(
      emp.salaryAmount,
    );
  }
  if (emp.payType === "PER_MILE" && emp.perMileRate != null) {
    return `${new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(emp.perMileRate)}/mi`;
  }
  if (emp.payType === "COMMISSION" && emp.commissionRate != null) {
    return `${commissionRateAsPercentPoints(emp.commissionRate)}%`;
  }
  if (emp.hourlyRate != null) {
    return `${new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(emp.hourlyRate)}/hr`;
  }
  return "—";
}

function EmployeeRowActions({
  emp,
  onStatus,
}: {
  emp: Employee;
  onStatus: (id: string, action: "activate" | "deactivate" | "terminate") => void;
}) {
  const t = useTranslations("employees");
  const [open, setOpen] = useState(false);

  return (
    <td className="table-actions">
      <Link href={`/employees/${emp.id}`} className="button-link">
        {t("view")}
      </Link>
      <Popover
        open={open}
        onOpenChange={setOpen}
        align="end"
        role="menu"
        className="actions-menu"
        trigger={({ ref, open: isOpen, toggle }) => (
          <button
            ref={ref as RefObject<HTMLButtonElement>}
            type="button"
            className="button-secondary button-compact"
            aria-haspopup="menu"
            aria-expanded={isOpen}
            onClick={toggle}
          >
            {t("actionsMenu")}
          </button>
        )}
      >
        {emp.isDraft ? (
          <Link
            href={`/employees/new?id=${emp.id}`}
            className="actions-menu-item"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            {t("resumeDraft")}
          </Link>
        ) : (
          <Link
            href={`/employees/${emp.id}?edit=1`}
            className="actions-menu-item"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            {t("edit")}
          </Link>
        )}
        {emp.status !== "ACTIVE" && !emp.isDraft ? (
          <button
            type="button"
            className="actions-menu-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onStatus(emp.id, "activate");
            }}
          >
            {t("activate")}
          </button>
        ) : null}
        {emp.status === "ACTIVE" ? (
          <button
            type="button"
            className="actions-menu-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onStatus(emp.id, "deactivate");
            }}
          >
            {t("deactivate")}
          </button>
        ) : null}
        {emp.status !== "TERMINATED" && !emp.isDraft ? (
          <button
            type="button"
            className="actions-menu-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onStatus(emp.id, "terminate");
            }}
          >
            {t("terminate")}
          </button>
        ) : null}
      </Popover>
    </td>
  );
}

export function EmployeesClient({ locale }: { locale: string }) {
  const t = useTranslations("employees");
  const tMissing = useTranslations("employees.missingChecklist");
  const tOptions = useTranslations("options");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [payType, setPayType] = useState("ALL");
  const [employmentType, setEmploymentType] = useState("ALL");

  const load = useCallback(() => {
    const params = new URLSearchParams({ includeDrafts: "1" });
    if (search.trim()) params.set("search", search.trim());
    if (status !== "ALL") params.set("status", status);
    if (payType !== "ALL") params.set("payType", payType);
    if (employmentType !== "ALL") params.set("employmentType", employmentType);

    fetch(`/api/employees?${params}`)
      .then((r) => r.json())
      .then((data) => setEmployees(data.employees || []))
      .finally(() => setLoading(false));
  }, [search, status, payType, employmentType]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredCount = useMemo(() => employees.length, [employees]);

  async function statusAction(id: string, action: "activate" | "deactivate" | "terminate") {
    await apiFetch(`/api/employees/${id}/status`, {
      method: "POST",
      body: JSON.stringify({ action }),
    });
    load();
  }

  if (loading) return <p className="muted">{t("loading")}</p>;

  if (employees.length === 0 && !search && status === "ALL" && payType === "ALL") {
    return (
      <EmptyState
        title={t("emptyTitle")}
        description={t("emptyBody")}
        action={
          <div className="stack">
            <ul className="empty-checklist">
              <li>{t("checklistAddEmployee")}</li>
              <li>{t("checklistCompensation")}</li>
              <li>{t("checklistRunPayroll")}</li>
            </ul>
            <Link href="/employees/new" className="button-primary">
              {t("addEmployee")}
            </Link>
          </div>
        }
      />
    );
  }

  return (
    <section className="stack">
      <PageHeader
        title={t("title")}
        actions={
          <Link href="/employees/new" className="button-primary">
            {t("addEmployee")}
          </Link>
        }
      />

      <div className="filter-bar card">
        <input
          type="search"
          placeholder={t("searchPlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={t("searchPlaceholder")}
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t("filterStatus")}>
          <option value="ALL">{t("filterAllStatus")}</option>
          {["DRAFT", "ACTIVE", "INACTIVE", "TERMINATED", "LEAVE", "SEASONAL"].map((s) => (
            <option key={s} value={s}>
              {tOptions(`employeeStatus.${s}`)}
            </option>
          ))}
        </select>
        <select value={payType} onChange={(e) => setPayType(e.target.value)} aria-label={t("filterPayType")}>
          <option value="ALL">{t("filterAllPayType")}</option>
          {["HOURLY", "SALARY", "PER_MILE", "PIECEWORK", "COMMISSION", "MIXED"].map((p) => (
            <option key={p} value={p}>
              {tOptions(`payType.${p}`)}
            </option>
          ))}
        </select>
        <select
          value={employmentType}
          onChange={(e) => setEmploymentType(e.target.value)}
          aria-label={t("filterEmploymentType")}
        >
          <option value="ALL">{t("filterAllEmployment")}</option>
          {["FULL_TIME", "PART_TIME", "CASUAL", "CONTRACT"].map((e) => (
            <option key={e} value={e}>
              {tOptions(`employmentType.${e}`)}
            </option>
          ))}
        </select>
      </div>

      <p className="muted">{t("resultCount", { count: filteredCount })}</p>

      <div className="table-wrap card">
        <table className="data-table">
          <thead>
            <tr>
              <th className="col-optional">{t("colNumber")}</th>
              <th>{t("colName")}</th>
              <th>{t("colStatus")}</th>
              <th>{t("colPayGroup")}</th>
              <th className="col-optional">{t("colPosition")}</th>
              <th className="col-optional">{t("colEmploymentType")}</th>
              <th className="col-optional">{t("colPayType")}</th>
              <th>{t("colRate")}</th>
              <th className="col-optional">{t("colLastPayroll")}</th>
              <th>{t("colActions")}</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((emp) => (
              <tr key={emp.id}>
                <td className="col-optional">{emp.employeeNumber}</td>
                <td>
                  <Link href={`/employees/${emp.id}`}>{emp.name}</Link>
                  {emp.isDraft || emp.status === "DRAFT" ? (
                    <div className="missing-checklist">
                      <span className="muted">{t("missingPrefix")} </span>
                      {(emp.missingChecklist || []).map((item, idx) => (
                        <span key={item.code}>
                          {idx > 0 ? ", " : null}
                          <Link href={item.fixHref} className="button-link">
                            {tMissing(item.labelKey)}
                          </Link>
                        </span>
                      ))}
                    </div>
                  ) : null}
                </td>
                <td>
                  <StatusBadge
                    label={tOptions(`employeeStatus.${emp.status}`)}
                    tone={toneForEmployeeStatus(emp.status)}
                  />
                </td>
                <td>{emp.payGroupName || t("payGroupNone")}</td>
                <td className="col-optional">{emp.positionTitle ?? "—"}</td>
                <td className="col-optional">
                  {tOptions(`employmentType.${emp.employmentType}`)}
                </td>
                <td className="col-optional">{tOptions(`payType.${emp.payType}`)}</td>
                <td>{formatRate(emp, locale)}</td>
                <td className="col-optional">
                  {emp.lastPayrollDate
                    ? new Date(emp.lastPayrollDate).toLocaleDateString(locale)
                    : "—"}
                </td>
                <EmployeeRowActions
                  emp={emp}
                  onStatus={(id, action) => void statusAction(id, action)}
                />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
