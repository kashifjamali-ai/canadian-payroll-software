"use client";

import { useTranslations } from "next-intl";
import type { PayStubPayload } from "@/lib/payroll/pay-stub";

function money(n: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(n);
}

function formatDate(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function PayStubCard({
  locale,
  stub,
  actions,
}: {
  locale: string;
  stub: PayStubPayload;
  actions?: React.ReactNode;
}) {
  const t = useTranslations("payStub");
  const tOptions = useTranslations("options");

  const companyName =
    stub.company.operatingName && stub.company.operatingName !== stub.company.legalName
      ? `${stub.company.legalName} · ${stub.company.operatingName}`
      : stub.company.legalName;
  const street = [stub.company.addressLine1, stub.company.addressLine2]
    .filter(Boolean)
    .join(", ");
  const locality = [stub.company.city, stub.company.provinceCode, stub.company.postalCode]
    .filter(Boolean)
    .join(" ");
  const bn =
    stub.company.craPayrollAccount ||
    (stub.company.businessNumber ? `BN ${stub.company.businessNumber}` : null);

  let payTypeLabel = stub.employee.payType;
  try {
    payTypeLabel = tOptions(`payType.${stub.employee.payType}`);
  } catch {
    /* keep code */
  }

  const province = stub.employee.provinceCode || stub.company.provinceCode || "";
  const paymentLine =
    stub.employee.paymentMethod === "DIRECT_DEPOSIT" && stub.employee.accountLast4
      ? t("directDepositEnding", { last4: stub.employee.accountLast4 })
      : stub.employee.paymentMethod || t("paymentMethodUnknown");

  return (
    <section className="card stack pay-stub-card" aria-label={t("title")}>
      {actions ? <div className="pay-stub-actions no-print">{actions}</div> : null}

      <div className="pay-stub-print">
        <header className="pay-stub-header">
          <div>
            <p className="pay-stub-brand">WageHub</p>
            <p className="pay-stub-company">{companyName}</p>
            {street ? <p className="pay-stub-meta">{street}</p> : null}
            {locality ? <p className="pay-stub-meta">{locality}</p> : null}
            {bn ? <p className="pay-stub-meta">{bn}</p> : null}
          </div>
          <div className="pay-stub-header-right">
            <p className="pay-stub-title">{t("title")}</p>
            <p className="pay-stub-meta">{t("estimateBadge")}</p>
            <p className="pay-stub-meta">
              {formatDate(stub.period.startDate, locale)} –{" "}
              {formatDate(stub.period.endDate, locale)}
            </p>
          </div>
        </header>

        <div className="pay-stub-identity">
          <div>
            <p className="muted">{t("employee")}</p>
            <p className="pay-stub-employee-name">{stub.employee.name}</p>
            <p className="muted">
              {t("employeeNumber", { number: stub.employee.employeeNumber })} · {payTypeLabel}
            </p>
            <p className="muted">{stub.employee.sinMasked}</p>
          </div>
          <dl className="pay-stub-period-dl">
            <div>
              <dt>{t("payPeriod")}</dt>
              <dd>
                {formatDate(stub.period.startDate, locale)} –{" "}
                {formatDate(stub.period.endDate, locale)}
              </dd>
            </div>
            <div>
              <dt>{t("payDate")}</dt>
              <dd>{formatDate(stub.period.payDate, locale)}</dd>
            </div>
            <div>
              <dt>{t("payType")}</dt>
              <dd>{payTypeLabel}</dd>
            </div>
            <div>
              <dt>{t("province")}</dt>
              <dd>{province || "—"}</dd>
            </div>
          </dl>
        </div>

        <section>
          <h2 className="pay-stub-section-title">{t("earnings")}</h2>
          <table className="pay-stub-table">
            <thead>
              <tr>
                <th>{t("description")}</th>
                <th className="num">{t("hoursUnits")}</th>
                <th className="num">{t("rate")}</th>
                <th className="num">{t("current")}</th>
                <th className="num">{t("ytd")}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{stub.current.earningsDescription}</td>
                <td className="num">
                  {stub.current.hoursOrUnits == null ? "—" : stub.current.hoursOrUnits}
                </td>
                <td className="num">{stub.current.rateDisplay ?? "—"}</td>
                <td className="num">{money(stub.current.grossPay, locale)}</td>
                <td className="num muted">{money(stub.ytd.grossPay, locale)}</td>
              </tr>
              {stub.current.vacation.method === "EACH_PAY" && stub.current.vacation.payout > 0 ? (
                <tr>
                  <td>{t("vacationPay")}</td>
                  <td className="num">—</td>
                  <td className="num">
                    {stub.current.vacation.percent != null
                      ? `${stub.current.vacation.percent}%`
                      : "—"}
                  </td>
                  <td className="num">{money(stub.current.vacation.payout, locale)}</td>
                  <td className="num muted">—</td>
                </tr>
              ) : null}
              <tr className="pay-stub-total-row">
                <td colSpan={3}>{t("grossPay")}</td>
                <td className="num">{money(stub.current.grossPay, locale)}</td>
                <td className="num muted">{money(stub.ytd.grossPay, locale)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section>
          <h2 className="pay-stub-section-title">{t("deductions")}</h2>
          <table className="pay-stub-table">
            <thead>
              <tr>
                <th>{t("description")}</th>
                <th className="num">{t("current")}</th>
                <th className="num">{t("ytd")}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{t("cpp")}</td>
                <td className="num">{money(stub.current.cpp, locale)}</td>
                <td className="num muted">{money(stub.ytd.cpp, locale)}</td>
              </tr>
              <tr>
                <td>{t("ei")}</td>
                <td className="num">{money(stub.current.ei, locale)}</td>
                <td className="num muted">{money(stub.ytd.ei, locale)}</td>
              </tr>
              <tr>
                <td>{t("federalTax")}</td>
                <td className="num">{money(stub.current.federalTax, locale)}</td>
                <td className="num muted">{money(stub.ytd.federalTax, locale)}</td>
              </tr>
              <tr>
                <td>
                  {province ? t("provincialTaxWithCode", { code: province }) : t("provincialTax")}
                </td>
                <td className="num">{money(stub.current.provincialTax, locale)}</td>
                <td className="num muted">{money(stub.ytd.provincialTax, locale)}</td>
              </tr>
              {stub.current.deductions > 0 ? (
                <tr>
                  <td>{t("otherDeductions")}</td>
                  <td className="num">{money(stub.current.deductions, locale)}</td>
                  <td className="num muted">—</td>
                </tr>
              ) : null}
              <tr className="pay-stub-total-row">
                <td>{t("totalDeductions")}</td>
                <td className="num">
                  {money(
                    stub.current.cpp +
                      stub.current.ei +
                      stub.current.tax +
                      stub.current.deductions,
                    locale,
                  )}
                </td>
                <td className="num muted">
                  {money(stub.ytd.cpp + stub.ytd.ei + stub.ytd.tax, locale)}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <div className="pay-stub-net">
          <span>{t("netPay")}</span>
          <strong>{money(stub.current.netPay, locale)}</strong>
        </div>

        <div className="pay-stub-footer-grid">
          <section>
            <h2 className="pay-stub-section-title">{t("vacation")}</h2>
            {stub.current.vacation.method === "EACH_PAY" ? (
              <p>
                {t("vacationPaidOut")}: {money(stub.current.vacation.payout, locale)}
              </p>
            ) : (
              <dl className="pay-stub-period-dl">
                <div>
                  <dt>{t("vacationRate")}</dt>
                  <dd>
                    {stub.current.vacation.percent != null
                      ? `${stub.current.vacation.percent}%`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>{t("vacationAccrued")}</dt>
                  <dd>{money(stub.current.vacation.accrued, locale)}</dd>
                </div>
                <div>
                  <dt>{t("vacationBalance")}</dt>
                  <dd>
                    {stub.current.vacation.runningBalance != null
                      ? stub.current.vacation.runningBalance
                      : "—"}
                  </dd>
                </div>
              </dl>
            )}
          </section>
          <section>
            <h2 className="pay-stub-section-title">{t("employerContributions")}</h2>
            <dl className="pay-stub-period-dl">
              <div>
                <dt>{t("employerCpp")}</dt>
                <dd>{money(stub.current.employerCpp, locale)}</dd>
              </div>
              <div>
                <dt>{t("employerEi")}</dt>
                <dd>{money(stub.current.employerEi, locale)}</dd>
              </div>
            </dl>
          </section>
        </div>

        <footer className="pay-stub-footnote">
          <p>{t("estimateDisclaimer")}</p>
          <p>
            {stub.payrollNumber ? t("payrollNumber", { number: stub.payrollNumber }) : null}
            {stub.payrollNumber ? " · " : null}
            {paymentLine}
          </p>
        </footer>
      </div>
    </section>
  );
}
