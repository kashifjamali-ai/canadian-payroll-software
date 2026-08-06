/** Business Number: exactly 9 digits */
export function normalizeBusinessNumber(input: string): string {
  return input.replace(/\D/g, "").slice(0, 9);
}

export function isValidBusinessNumber(input: string): boolean {
  return /^\d{9}$/.test(normalizeBusinessNumber(input));
}

export function formatBusinessNumber(input: string): string {
  return normalizeBusinessNumber(input);
}

/**
 * CRA payroll program account: 15 chars #########RP#### 
 * e.g. 123456789RP0001
 */
export function normalizeCraPayrollAccount(input: string): string {
  return input.replace(/[\s-]/g, "").toUpperCase();
}

export function isValidCraPayrollAccount(input: string): boolean {
  return /^\d{9}RP\d{4}$/.test(normalizeCraPayrollAccount(input));
}

export function maskCraPayrollAccount(input: string | null | undefined): string {
  if (!input) return "—";
  const v = normalizeCraPayrollAccount(input);
  if (v.length < 6) return "••••••";
  return `${"•".repeat(v.length - 4)}${v.slice(-4)}`;
}

/** GST/HST: #########RT#### */
export function normalizeGstHst(input: string): string {
  return input.replace(/[\s-]/g, "").toUpperCase();
}

export function isValidGstHst(input: string): boolean {
  const v = normalizeGstHst(input);
  if (!v) return true; // optional
  return /^\d{9}RT\d{4}$/.test(v);
}

export function isValidCanadianPostalCode(input: string): boolean {
  return /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(input.trim());
}

export function normalizePostalCode(input: string): string {
  const compact = input.replace(/\s+/g, "").toUpperCase();
  if (compact.length !== 6) return input.trim().toUpperCase();
  return `${compact.slice(0, 3)} ${compact.slice(3)}`;
}
