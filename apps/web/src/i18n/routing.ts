import {
  DEFAULT_INTERFACE_LOCALE,
  INTERFACE_LOCALES,
} from "@wagehub/i18n";
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: [...INTERFACE_LOCALES],
  defaultLocale: DEFAULT_INTERFACE_LOCALE,
  localePrefix: "always",
});
