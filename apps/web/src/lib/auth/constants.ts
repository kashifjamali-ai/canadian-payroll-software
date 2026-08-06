export const SESSION_COOKIE = "wagehub_session";
export const MFA_COOKIE = "wagehub_mfa_pending";

export const SESSION_DAYS = 14;
export const EMAIL_VERIFY_HOURS = 24;
export const PASSWORD_RESET_HOURS = 1;
export const MFA_PENDING_MINUTES = 10;

export const CANADIAN_PROVINCES = [
  "AB",
  "BC",
  "MB",
  "NB",
  "NL",
  "NS",
  "NT",
  "NU",
  "ON",
  "PE",
  "SK",
  "YT",
] as const;

export type ProvinceCode = (typeof CANADIAN_PROVINCES)[number];

export function isSupportedCompanyProvince(code: string): code is ProvinceCode {
  return (CANADIAN_PROVINCES as readonly string[]).includes(code);
}
