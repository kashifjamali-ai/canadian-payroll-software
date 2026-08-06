/**
 * WageHub locale configuration
 *
 * ============================================================================
 * USER INTERFACE LANGUAGES (MVP)
 * ============================================================================
 * - English (en-CA)
 * - Punjabi Gurmukhi (pa-Guru-CA)
 * - Simplified Chinese (zh-Hans-CA)
 *
 * Resolution: user preferred locale → company default locale → en-CA
 *
 * ============================================================================
 * OFFICIAL PAYROLL / COMPLIANCE DOCUMENTS (MVP)
 * ============================================================================
 * Document language is stored and resolved separately from the UI language.
 * For MVP, document locale is fixed to English (en-CA) for all of:
 * - Pay stubs
 * - Payroll registers
 * - Payroll summaries
 * - PD7A working papers
 * - T4 slips
 * - T4 summaries
 * - Records of Employment (ROE)
 * - Remittance reports
 * - Payroll journal reports
 * - Tax reports
 * - Audit reports
 *
 * Additional document languages may be enabled in a future release without
 * changing the payroll calculation engine.
 *
 * ============================================================================
 * HARD RULES
 * ============================================================================
 * 1. UI may be English, Punjabi, or Simplified Chinese.
 * 2. Payroll calculations are identical regardless of UI language.
 * 3. Pay stubs and official documents are always generated in English (MVP).
 * 4. Company names, employee names, and user-entered data are never
 *    automatically translated.
 * 5. UI locale and document locale are separate concerns.
 * 6. MVP document locale is locked to en-CA.
 * 7. Payroll amounts remain in CAD; Canadian English formatting on documents.
 */

export const DEFAULT_INTERFACE_LOCALE = "en-CA" as const;

/** Locked for MVP. Future releases may expand DOCUMENT_LOCALES_ENABLED. */
export const MVP_DOCUMENT_LOCALE = "en-CA" as const;

/** Locales enabled for the application interface in MVP. */
export const INTERFACE_LOCALES = ["en-CA", "pa-Guru-CA", "zh-Hans-CA"] as const;

export type InterfaceLocale = (typeof INTERFACE_LOCALES)[number];

/**
 * Declared for future UI enablement only.
 * Not selectable in MVP.
 */
export const FUTURE_INTERFACE_LOCALES = ["fr-CA", "zh-Hant-CA"] as const;

export type FutureInterfaceLocale = (typeof FUTURE_INTERFACE_LOCALES)[number];

/**
 * Document locales that may be used for official output generation.
 * MVP: English only. Expand this list in a future release without
 * touching payroll calculation engines.
 */
export const DOCUMENT_LOCALES_ENABLED = [MVP_DOCUMENT_LOCALE] as const;

export type DocumentLocale = (typeof DOCUMENT_LOCALES_ENABLED)[number];

/**
 * Official document kinds that must use resolveDocumentLocale() in MVP.
 * Listed for architecture clarity; generators will reference these later.
 */
export const OFFICIAL_DOCUMENT_KINDS = [
  "pay_stub",
  "payroll_register",
  "payroll_summary",
  "pd7a_working_paper",
  "t4_slip",
  "t4_summary",
  "roe",
  "remittance_report",
  "payroll_journal_report",
  "tax_report",
  "audit_report",
] as const;

export type OfficialDocumentKind = (typeof OFFICIAL_DOCUMENT_KINDS)[number];

export type LocaleCode = InterfaceLocale | FutureInterfaceLocale;

export function isInterfaceLocale(value: string | null | undefined): value is InterfaceLocale {
  return (
    typeof value === "string" &&
    (INTERFACE_LOCALES as readonly string[]).includes(value)
  );
}

export function isDocumentLocale(value: string | null | undefined): value is DocumentLocale {
  return (
    typeof value === "string" &&
    (DOCUMENT_LOCALES_ENABLED as readonly string[]).includes(value)
  );
}

/**
 * Resolves the UI locale.
 * User preference overrides company default; both fall back to en-CA.
 * Does not affect document generation or payroll calculations.
 */
export function resolveInterfaceLocale(options?: {
  userPreferredLocale?: string | null;
  companyDefaultLocale?: string | null;
}): InterfaceLocale {
  if (isInterfaceLocale(options?.userPreferredLocale)) {
    return options.userPreferredLocale;
  }
  if (isInterfaceLocale(options?.companyDefaultLocale)) {
    return options.companyDefaultLocale;
  }
  return DEFAULT_INTERFACE_LOCALE;
}

/**
 * Resolves the document locale for official payroll/compliance outputs.
 * MVP: always en-CA, ignoring UI language and any requested override.
 * Future: may honor an enabled document locale without changing payroll math.
 */
export function resolveDocumentLocale(_options?: {
  userPreferredLocale?: string | null;
  companyDefaultLocale?: string | null;
  requestedDocumentLocale?: string | null;
  documentKind?: OfficialDocumentKind;
}): DocumentLocale {
  return MVP_DOCUMENT_LOCALE;
}
