"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { PayStubCard } from "@/components/payroll/pay-stub";
import type { PayStubPayload } from "@/lib/payroll/pay-stub";

export function PayStubClient({
  locale,
  payRunId,
  employeeId,
}: {
  locale: string;
  payRunId: string;
  employeeId: string;
}) {
  const t = useTranslations("payStub");
  const tComplete = useTranslations("payrollComplete");
  const [stub, setStub] = useState<PayStubPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/payroll/history/${payRunId}/stubs/${employeeId}`)
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          setError(data.error || t("notFound"));
          setStub(null);
          return;
        }
        setStub(data.stub || null);
      })
      .catch(() => setError(t("notFound")))
      .finally(() => setLoading(false));
  }, [payRunId, employeeId, t]);

  return (
    <div className="stack">
      <PageHeader
        title={stub ? t("pageTitle", { name: stub.employee.name }) : t("title")}
        subtitle={t("pageSubtitle")}
        actions={
          <Link href={`/payroll/history/${payRunId}`} className="button-secondary">
            {tComplete("detailBack")}
          </Link>
        }
      />
      {loading ? <p className="muted">{t("loading")}</p> : null}
      {error ? <p className="form-message">{error}</p> : null}
      {stub ? (
        <PayStubCard
          locale={locale}
          stub={stub}
          actions={
            <button type="button" className="button-secondary" onClick={() => window.print()}>
              {t("print")}
            </button>
          }
        />
      ) : null}
    </div>
  );
}
