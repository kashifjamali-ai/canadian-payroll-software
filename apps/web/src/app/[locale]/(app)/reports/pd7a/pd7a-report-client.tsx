"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shell/page-header";

type RemittanceSummary = {
  period: { label: string; payDate: string };
  remitterType: string;
  remitterRuleKey: string;
  dueDate: string;
  amounts: {
    employeeCpp: number;
    employerCpp: number;
    employeeEi: number;
    employerEi: number;
    incomeTax: number;
    totalRemittance: number;
  };
};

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

export function Pd7aReportClient({ locale }: { locale: string }) {
  const t = useTranslations("reports");
  const tOptions = useTranslations("options");
  const searchParams = useSearchParams();
  const payRunId = searchParams.get("payRunId");
  const [remittance, setRemittance] = useState<RemittanceSummary | null>(null);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    const qs = payRunId ? `?payRunId=${encodeURIComponent(payRunId)}` : "";
    fetch(`/api/reports/remittance-summary${qs}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.summary) setRemittance(data.summary);
        else setEmpty(true);
      })
      .catch(() => setEmpty(true));
  }, [payRunId]);

  return (
    <div className="stack">
      <PageHeader
        title={t("taxonomy.pd7a.title")}
        subtitle={t("taxonomy.pd7a.description")}
        actions={
          <Link href="/reports" className="button-secondary">
            {t("backToReports")}
          </Link>
        }
      />

      <section className="card stack">
        {remittance ? (
          <div className="stack">
            <p className="field-hint" role="note">
              {t("estimateBanner")}
            </p>
            <p className="muted">
              {remittance.period.label} · {formatDate(remittance.period.payDate, locale)}
            </p>
            <dl className="onboarding-review">
              <div>
                <dt>{t("remitterType")}</dt>
                <dd>{remittance.remitterType}</dd>
              </div>
              <div>
                <dt>{t("dueDateEst")}</dt>
                <dd>{formatDate(remittance.dueDate, locale)}</dd>
              </div>
              <div>
                <dt>{t("rule")}</dt>
                <dd>{tOptions(remittance.remitterRuleKey as "remitterRegularHint")}</dd>
              </div>
              <div>
                <dt>{t("totalRemittanceEst")}</dt>
                <dd>{money(remittance.amounts.totalRemittance, locale)}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <EmptyState
            title={t("emptyTitle")}
            description={empty ? t("noRunsYet") : t("emptyBody")}
          />
        )}
      </section>
    </div>
  );
}
