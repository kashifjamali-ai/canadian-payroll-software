/** Normalize SIN input to 9 digits. Accepts spaces/hyphens while typing. */
export function normalizeSinDigits(input: string): string {
  return input.replace(/\D/g, "");
}

const PLACEHOLDER_TOKENS = new Set([
  "",
  "UNKNOWN",
  "NO_SIN",
  "NOSIN",
  "TEMPORARY",
  "TEMP",
  "N/A",
  "NA",
  "NONE",
]);

/**
 * Canadian SIN checksum (Luhn-like) for permanent SINs (leading 1–7).
 */
export function isValidCanadianSin(input: string): boolean {
  const digits = normalizeSinDigits(input);
  if (!/^\d{9}$/.test(digits)) return false;
  if (digits[0] === "0" || digits[0] === "8" || digits[0] === "9") {
    return false;
  }

  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    let n = Number(digits[i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

/**
 * Temporary / unknown / not-yet-issued SIN values employers may use before year-end.
 * These are allowed for onboarding but flagged as needing verification before T4.
 */
export function isPlaceholderOrTemporarySin(input: string): boolean {
  const raw = input.trim().toUpperCase().replace(/\s+/g, "");
  if (PLACEHOLDER_TOKENS.has(raw)) return true;
  const digits = normalizeSinDigits(input);
  if (!/^\d{9}$/.test(digits)) return false;
  if (digits === "000000000" || digits === "999999999") return true;
  // Historical temporary SINs often start with 9 (or 8)
  if (digits[0] === "9" || digits[0] === "8") return true;
  return false;
}

/** Accept permanent valid SIN or placeholder/temporary for employee creation. */
export function canStoreSin(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return true; // empty allowed — finalize warns, does not block
  if (isPlaceholderOrTemporarySin(trimmed)) return true;
  return isValidCanadianSin(trimmed);
}

export function sinNeedsYearEndVerification(input: string | null | undefined): boolean {
  if (!input?.trim()) return true;
  if (isPlaceholderOrTemporarySin(input)) return true;
  return !isValidCanadianSin(input);
}

export function formatSinDisplay(digits: string): string {
  const d = normalizeSinDigits(digits);
  if (d.length !== 9) return digits;
  return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
}

export function maskSin(last3: string | null | undefined): string {
  if (!last3 || last3.length < 1) return "*** *** ***";
  const tail = last3.slice(-3).padStart(3, "*");
  return `*** *** ${tail}`;
}
