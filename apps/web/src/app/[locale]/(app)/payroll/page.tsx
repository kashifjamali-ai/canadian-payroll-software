import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";

import { requireCompanyContext } from "@/lib/tenant/guards";

import { PayrollWizardClient } from "./payroll-wizard-client";

type PageProps = { params: Promise<{ locale: string }> };

export default async function PayrollPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireCompanyContext(locale);
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <PayrollWizardClient locale={locale} />
    </Suspense>
  );
}


