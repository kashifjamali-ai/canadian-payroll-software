"use client";

import { useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { apiFetch } from "@/lib/auth/fetch";
import { commissionRateAsPercentPoints } from "@/lib/payroll/commission";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge, toneForEmployeeStatus } from "@/components/shell/status-badge";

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
  const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const placeMenu = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const menuWidth = menuRef.current?.offsetWidth || 192;
    const menuHeight = menuRef.current?.offsetHeight || 160;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight + gap + 8 && rect.top > spaceBelow;
    const top = openUp
      ? Math.max(8, rect.top - menuHeight - gap)
      : Math.min(window.innerHeight - menuHeight - 8, rect.bottom + gap);
    const left = Math.min(
      Math.max(8, rect.right - menuWidth),
      window.innerWidth - menuWidth - 8,
    );
    setMenuStyle({
      position: "fixed",
      top,
      left,
      right: "auto",
      zIndex: 300,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setMenuStyle(null);
      return;
    }
    placeMenu();
  }, [open, placeMenu]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node;
      if (wrapRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onReposition() {
      placeMenu();
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, placeMenu]);

  const menu = open ? (
    <div
      ref={menuRef}
      className="actions-menu actions-menu-portal card"
      role="menu"
      style={menuStyle ?? { position: "fixed", top: -9999, left: -9999, zIndex: 300 }}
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
    </div>
  ) : null;

  return (
    <td className="table-actions">
      <Link href={`/employees/${emp.id}`} className="button-link">
        {t("view")}
      </Link>
      <div className="actions-menu-wrap" ref={wrapRef}>
        <button
          ref={buttonRef}
          type="button"
          className="button-secondary button-compact"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {t("actionsMenu")}
        </button>
        {typeof document !== "undefined" && menu
          ? createPortal(menu, document.body)
          : null}
      </div>
    </td>
  );
}

export function EmployeesClient({ locale }: { locale: string }) {
  const t = useTranslations("employees");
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
                  {emp.isDraft ? <StatusBadge label={t("draftBadge")} tone="neutral" /> : null}
                </td>
                <td>
                  <StatusBadge
                    label={tOptions(`employeeStatus.${emp.status}`)}
                    tone={toneForEmployeeStatus(emp.status)}
                  />
                </td>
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
