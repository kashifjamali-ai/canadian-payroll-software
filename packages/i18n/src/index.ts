import enCA from "./messages/en-CA.json";
import paGuruCA from "./messages/pa-Guru-CA.json";
import zhHansCA from "./messages/zh-Hans-CA.json";

export {
  DEFAULT_INTERFACE_LOCALE,
  DOCUMENT_LOCALES_ENABLED,
  FUTURE_INTERFACE_LOCALES,
  INTERFACE_LOCALES,
  MVP_DOCUMENT_LOCALE,
  OFFICIAL_DOCUMENT_KINDS,
  isDocumentLocale,
  isInterfaceLocale,
  resolveDocumentLocale,
  resolveInterfaceLocale,
} from "./locales";

export type {
  DocumentLocale,
  FutureInterfaceLocale,
  InterfaceLocale,
  LocaleCode,
  OfficialDocumentKind,
} from "./locales";


/**
 * UI message catalogs only.
 * Official payroll documents use MVP_DOCUMENT_LOCALE (en-CA) and are not
 * driven by these interface translations in MVP.
 */
export const interfaceMessages = {
  "en-CA": enCA,
  "pa-Guru-CA": paGuruCA,
  "zh-Hans-CA": zhHansCA,
} as const;

export type InterfaceMessages = typeof enCA;
