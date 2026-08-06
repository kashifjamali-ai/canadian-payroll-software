"use client";

import { INTERFACE_LOCALES, type InterfaceLocale } from "@wagehub/i18n";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

const LABEL_KEYS: Record<InterfaceLocale, "enCA" | "paGuruCA" | "zhHansCA"> = {
  "en-CA": "enCA",
  "pa-Guru-CA": "paGuruCA",
  "zh-Hans-CA": "zhHansCA",
};

export function LanguageSwitcher() {
  const t = useTranslations("language");
  const locale = useLocale() as InterfaceLocale;
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div className="language-switcher">
      <label htmlFor="language-switcher">{t("label")}</label>
      <select
        id="language-switcher"
        value={locale}
        onChange={(event) => {
          const nextLocale = event.target.value as InterfaceLocale;
          router.replace(pathname, { locale: nextLocale });
        }}
      >
        {INTERFACE_LOCALES.map((code) => (
          <option key={code} value={code}>
            {t(LABEL_KEYS[code])}
          </option>
        ))}
      </select>
    </div>
  );
}
