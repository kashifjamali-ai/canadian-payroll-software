export function maskIdentifier(value: string | null | undefined, visible = 4): string {
  if (!value) return "—";
  const trimmed = value.trim();
  if (trimmed.length <= visible) return "••••";
  return `${"•".repeat(Math.max(4, trimmed.length - visible))}${trimmed.slice(-visible)}`;
}
