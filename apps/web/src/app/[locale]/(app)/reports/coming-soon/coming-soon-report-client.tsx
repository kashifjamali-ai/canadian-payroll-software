"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/shell/page-header";

const KEYS = ["vacation", "t4History"] as const;
type ComingSoonKey = (typeof KEYS)[number];

function resolveKey(raw: string | null): ComingSoonKey {
  if (raw && (KEYS as readonly string[]).includes(raw)) return raw as ComingSoonKey;
  return "vacation";
}

export function ComingSoonReportClient() {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  const searchParams = useSearchParams();
  const key = resolveKey(searchParams.get("key"));

  return (
    <div className="stack">
      <PageHeader
        title={t(`taxonomy.${key}.title`)}
        subtitle={t(`taxonomy.${key}.description`)}
        actions={
          <Link href="/reports" className="button-secondary">
            {t("backToReports")}
          </Link>
        }
      />
      <section className="card">
        <EmptyState
          title={tCommon("comingSprint3")}
          description={t(`taxonomy.${key}.description`)}
        />
      </section>
    </div>
  );
}
