import { decryptSecret, encryptSecret, sha256 } from "@/lib/auth/crypto";

/** Normalize SIN input to 9 digits. Accepts spaces/hyphens while typing. */
export function normalizeSinDigits(input: string): string {
  return input.replace(/\D/g, "");
}

/**
 * Canadian SIN checksum (Luhn-like):
 * Double every second digit from the right; sum digits; total % 10 === 0.
 */
export function isValidCanadianSin(input: string): boolean {
  const digits = normalizeSinDigits(input);
  if (!/^\d{9}$/.test(digits)) return false;
  // SINs starting with 0 or 8/9 are invalid for standard assignment patterns
  // (0 unused; 8 temporary historically; 9 not used). Still require checksum.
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

export function encryptSin(digits: string) {
  const normalized = normalizeSinDigits(digits);
  if (!isValidCanadianSin(normalized)) {
    throw new Error("INVALID_SIN");
  }
  return {
    sinCiphertext: encryptSecret(normalized),
    sinLast3: normalized.slice(-3),
    sinHash: sha256(`sin:${normalized}`),
    sinMasked: maskSin(normalized.slice(-3)),
  };
}

export function decryptSin(ciphertext: string): string {
  return decryptSecret(ciphertext);
}
