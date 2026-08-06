import type { ReactNode } from "react";

type BadgeVariant = "default" | "ok" | "warn" | "danger" | "neutral";

export function Badge({
  variant = "default",
  children,
}: {
  variant?: BadgeVariant;
  children: ReactNode;
}) {
  const cls = variant === "default" ? "badge" : `badge ${variant}`;
  return <span className={cls}>{children}</span>;
}
