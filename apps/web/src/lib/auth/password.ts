import bcrypt from "bcryptjs";

const ROUNDS = 12;

const COMMON_PASSWORDS = new Set(
  [
    "password",
    "password123",
    "password123!",
    "123456789012",
    "qwertyuiop1!",
    "letmein1234!",
    "welcome1234!",
    "adminadmin1!",
    "changeme123!",
    "wagehub1234!",
  ].map((p) => p.toLowerCase()),
);

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, ROUNDS);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function validatePasswordStrength(password: string): string | null {
  // Do not trim — spaces are significant.
  if (password.length < 12) {
    return "Password must be at least 12 characters.";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must include at least one uppercase letter.";
  }
  if (!/[a-z]/.test(password)) {
    return "Password must include at least one lowercase letter.";
  }
  if (!/[0-9]/.test(password)) {
    return "Password must include at least one number.";
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Password must include at least one special character.";
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return "Please choose a less common password.";
  }
  return null;
}

export function passwordsMatch(password: string, confirmPassword: string): boolean {
  return password === confirmPassword;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
