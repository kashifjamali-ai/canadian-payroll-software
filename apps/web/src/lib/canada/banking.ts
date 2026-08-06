import { decryptSecret, encryptSecret } from "@/lib/auth/crypto";

export function normalizeInstitution(input: string): string {
  return input.replace(/\D/g, "").slice(0, 3);
}

export function normalizeTransit(input: string): string {
  return input.replace(/\D/g, "").slice(0, 5);
}

export function normalizeAccount(input: string): string {
  return input.replace(/\D/g, "").slice(0, 12);
}

export function isValidInstitution(input: string): boolean {
  return /^\d{3}$/.test(normalizeInstitution(input));
}

export function isValidTransit(input: string): boolean {
  return /^\d{5}$/.test(normalizeTransit(input));
}

export function isValidAccount(input: string): boolean {
  const a = normalizeAccount(input);
  return a.length >= 5 && a.length <= 12;
}

export function maskAccount(account: string): string {
  const a = normalizeAccount(account);
  if (a.length <= 4) return "••••";
  return `${"•".repeat(Math.max(4, a.length - 4))}${a.slice(-4)}`;
}

export function encryptBankAccount(account: string) {
  const normalized = normalizeAccount(account);
  return {
    accountCiphertext: encryptSecret(normalized),
    accountNumberMasked: maskAccount(normalized),
  };
}

export function decryptBankAccount(ciphertext: string): string {
  return decryptSecret(ciphertext);
}
