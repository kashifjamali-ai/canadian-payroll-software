"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { apiFetch } from "@/lib/auth/fetch";
import { mockGrossPreview } from "@/lib/payroll/mock-calc";

type HoursRow = {
  employeeId: string;
  name: string;
  payType: string;
  hourlyRate: number;
  pieceRate: number;
  regularHours: number;
  overtimeHours: number;
  vacationHours: number;
  statHolidayHours: number;
  sickHours: number;
  bonusAmount: number;
  commissionAmount: number;
  pieceUnits: number;
};

function grossPreview(row: HoursRow) {
  return mockGrossPreview({
    payType: row.payType,
    hourlyRate: row.hourlyRate,
    pieceRate: row.pieceRate,
    pieceUnits: row.pieceUnits,
    regularHours: row.regularHours,
    overtimeHours: row.overtimeHours,
    bonusAmount: row.bonusAmount,
    commissionAmount: row.commissionAmount,
  });
}

export function EnterHoursClient({ locale }: { locale: string }) {
  const t = useTranslations("enterHours");
  const [rows, setRows] = useState<HoursRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetch("/api/employees"), fetch("/api/payroll/hours")])
      .then(async ([empRes, hoursRes]) => {
        const empData = await empRes.json();
        const hoursData = await hoursRes.json();
        const savedMap = new Map<string, HoursRow>(
          (hoursData.items || []).map((i: HoursRow) => [i.employeeId, i]),
        );
        const employees: {
          id: string;
          name: string;
          payType: string;
          status: string;
          hourlyRate: number | null;
          pieceRate?: number | null;
        }[] = empData.employees || [];
        setRows(
          employees
            .filter((e) => e.status === "ACTIVE" || savedMap.has(e.id))
            .map((e) => {
              const saved = savedMap.get(e.id);
                return {
                  employeeId: e.id,
                  name: e.name,
                  payType: e.payType,
                  hourlyRate: saved?.hourlyRate ?? e.hourlyRate ?? 0,
                  pieceRate: saved?.pieceRate ?? e.pieceRate ?? 0,
                  regularHours: saved?.regularHours ?? 0,
                  overtimeHours: saved?.overtimeHours ?? 0,
                  vacationHours: saved?.vacationHours ?? 0,
                  statHolidayHours: saved?.statHolidayHours ?? 0,
                  sickHours: saved?.sickHours ?? 0,
                  bonusAmount: saved?.bonusAmount ?? 0,
                  commissionAmount: saved?.commissionAmount ?? 0,
                  pieceUnits: saved?.pieceUnits ?? 0,
                };
            }),
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const totalGross = useMemo(() => rows.reduce((sum, row) => sum + grossPreview(row), 0), [rows]);

  function updateRow(index: number, field: keyof HoursRow, value: number) {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  }

  async function saveHours() {
    setSaving(true);
    setMessage(null);
    const response = await apiFetch("/api/payroll/hours", {
      method: "POST",
      body: JSON.stringify({
        items: rows.map((r) => ({
          employeeId: r.employeeId,
          hourlyRate: r.hourlyRate,
          pieceRate: r.pieceRate,
          regularHours: r.regularHours,
          overtimeHours: r.overtimeHours,
          vacationHours: r.vacationHours,
          statHolidayHours: r.statHolidayHours,
          sickHours: r.sickHours,
          bonusAmount: r.bonusAmount,
          commissionAmount: r.commissionAmount,
          pieceUnits: r.pieceUnits,
        })),
      }),
    });
    setSaving(false);
    if (response.ok) setMessage(t("saved"));
  }

  const currency = (n: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);

  if (loading) return <p className="muted">{t("loading")}</p>;

  if (rows.length === 0) {
    return (
      <section className="card stack">
        <div className="page-header">
          <h1>{t("title")}</h1>
          <Link href="/payroll" className="button-link">
            {t("backToPayroll")}
          </Link>
        </div>
        <EmptyState
          title={t("emptyTitle")}
          description={t("emptyBody")}
          action={
            <Link href="/employees/new" className="button-primary">
              {t("addEmployee")}
            </Link>
          }
        />
      </section>
    );
  }

  return (
    <section className="card stack">
      <div className="page-header">
        <h1>{t("title")}</h1>
        <Link href="/payroll" className="button-link">
          {t("backToPayroll")}
        </Link>
      </div>

      <div className="table-wrap hours-grid-wrap">
        <table className="data-table hours-grid">
          <thead>
            <tr>
              <th>{t("colEmployee")}</th>
              <th>{t("colPayType")}</th>
              <th>{t("colHourlyRate")}</th>
              <th>{t("colRegular")}</th>
              <th>{t("colOt")}</th>
              <th>{t("colPieceUnits")}</th>
              <th>{t("colVacation")}</th>
              <th>{t("colStatHoliday")}</th>
              <th>{t("colSick")}</th>
              <th>{t("colBonus")}</th>
              <th>{t("colCommission")}</th>
              <th>{t("colGrossPreview")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={row.employeeId}>
                <td>{row.name}</td>
                <td>{row.payType}</td>
                <td>{currency(row.hourlyRate)}</td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    className="hours-input"
                    value={row.regularHours || ""}
                    onChange={(e) => updateRow(idx, "regularHours", parseFloat(e.target.value) || 0)}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    className="hours-input"
                    value={row.overtimeHours || ""}
                    onChange={(e) => updateRow(idx, "overtimeHours", parseFloat(e.target.value) || 0)}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    className="hours-input"
                    value={row.pieceUnits || ""}
                    onChange={(e) => updateRow(idx, "pieceUnits", parseFloat(e.target.value) || 0)}
                    disabled={row.payType !== "PIECEWORK"}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    className="hours-input"
                    value={row.vacationHours || ""}
                    onChange={(e) => updateRow(idx, "vacationHours", parseFloat(e.target.value) || 0)}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    className="hours-input"
                    value={row.statHolidayHours || ""}
                    onChange={(e) =>
                      updateRow(idx, "statHolidayHours", parseFloat(e.target.value) || 0)
                    }
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    className="hours-input"
                    value={row.sickHours || ""}
                    onChange={(e) => updateRow(idx, "sickHours", parseFloat(e.target.value) || 0)}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="hours-input"
                    value={row.bonusAmount || ""}
                    onChange={(e) => updateRow(idx, "bonusAmount", parseFloat(e.target.value) || 0)}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="hours-input"
                    value={row.commissionAmount || ""}
                    onChange={(e) =>
                      updateRow(idx, "commissionAmount", parseFloat(e.target.value) || 0)
                    }
                  />
                </td>
                <td>{currency(grossPreview(row))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={11} className="text-right">
                <strong>{t("totalGrossPreview")}</strong>
              </td>
              <td>
                <strong>{currency(totalGross)}</strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="quick-actions">
        <button type="button" className="button-primary" onClick={saveHours} disabled={saving}>
          {t("saveHours")}
        </button>
      </div>
      {message ? <p className="badge ok">{message}</p> : null}
    </section>
  );
}
