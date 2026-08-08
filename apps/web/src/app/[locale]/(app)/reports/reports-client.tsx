"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { StatusBadge } from "@/components/shell/status-badge";

type ReportKey =
  | "payPeriod"
  | "summaryByDate"
  | "detailByDate"
  | "detailByEmployee"
  | "pd7a"
  | "vacation"
  | "custom"
  | "t4History"
  | "t4aHistory"
  | "auditLog";

const TAXONOMY: Array<{
  key: ReportKey;
  href: string;
  comingSoon?: boolean;
  contractorFirst?: boolean;
  live?: boolean;
}> = [
  { key: "payPeriod", href: "/reports/pay-period", live: true },
  { key: "summaryByDate", href: "/reports/custom?base=SUMMARY_BY_DATE", live: true },
  { key: "detailByDate", href: "/reports/custom?base=DETAIL_BY_DATE", live: true },
  { key: "detailByEmployee", href: "/reports/custom?base=DETAIL_BY_EMPLOYEE", live: true },
  { key: "pd7a", href: "/reports/pd7a", live: true },
  { key: "vacation", href: "/reports/coming-soon?key=vacation", comingSoon: true },
  { key: "custom", href: "/reports/custom", live: true },
  { key: "t4History", href: "/reports/coming-soon?key=t4History", comingSoon: true },
  { key: "t4aHistory", href: "/contractors", contractorFirst: true },
  { key: "auditLog", href: "/company-settings?tab=auditLog" },
];

export function ReportsClient() {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");

  function titleFor(key: ReportKey) {
    if (key === "auditLog") return t("categories.auditLog.title");
    return t(`taxonomy.${key}.title`);
  }

  function descriptionFor(key: ReportKey) {
    if (key === "auditLog") return t("auditLogLinkHelp");
    return t(`taxonomy.${key}.description`);
  }

  function badgeFor(item: (typeof TAXONOMY)[number]) {
    if (item.comingSoon) return <StatusBadge label={tCommon("comingSprint3")} tone="neutral" />;
    if (item.contractorFirst) return <StatusBadge label={t("contractorPrerequisite")} tone="info" />;
    return <StatusBadge label={t("available")} tone="ok" />;
  }

  return (
    <div className="stack">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <section className="card stack">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h2>{t("taxonomyTitle")}</h2>
            <p className="muted">{t("taxonomyHelp")}</p>
          </div>
        </div>
        <ul className="report-index-list">
          {TAXONOMY.map((item) => (
            <li key={item.key}>
              <Link href={item.href} className="report-index-row">
                <span className="report-index-copy">
                  <strong>{titleFor(item.key)}</strong>
                  <span className="muted">{descriptionFor(item.key)}</span>
                </span>
                {badgeFor(item)}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="muted">
        <Link href="/payroll" className="button-link">
          {t("goToPayroll")}
        </Link>
      </p>
    </div>
  );
}
