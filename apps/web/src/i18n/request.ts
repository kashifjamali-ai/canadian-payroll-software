import {
  DEFAULT_INTERFACE_LOCALE,
  interfaceMessages,
  isInterfaceLocale,
  type InterfaceLocale,
} from "@wagehub/i18n";
import { getRequestConfig } from "next-intl/server";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale: InterfaceLocale = isInterfaceLocale(requested)
    ? requested
    : DEFAULT_INTERFACE_LOCALE;

  return {
    locale,
    messages: interfaceMessages[locale],
  };
});
