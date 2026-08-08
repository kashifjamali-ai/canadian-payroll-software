import { decryptSecret, encryptSecret, sha256 } from "@/lib/auth/crypto";
import {
  canStoreSin,
  isValidCanadianSin,
  maskSin,
  normalizeSinDigits,
  sinNeedsYearEndVerification,
} from "@/lib/canada/sin";

export function encryptSin(digits: string, options?: { allowTemporary?: boolean }) {
  const normalized = normalizeSinDigits(digits);
  const allowTemp = options?.allowTemporary !== false;
  if (allowTemp) {
    if (!canStoreSin(digits) && !canStoreSin(normalized)) {
      throw new Error("INVALID_SIN");
    }
  } else if (!isValidCanadianSin(normalized)) {
    throw new Error("INVALID_SIN");
  }

  const storeDigits =
    /^\d{9}$/.test(normalized) ? normalized : normalizeSinDigits(digits) || "000000000";

  return {
    sinCiphertext: encryptSecret(storeDigits),
    sinLast3: storeDigits.slice(-3),
    sinHash: sha256(`sin:${storeDigits}`),
    sinMasked: maskSin(storeDigits.slice(-3)),
    sinNeedsVerification: sinNeedsYearEndVerification(digits),
  };
}

export function decryptSin(ciphertext: string): string {
  return decryptSecret(ciphertext);
}
