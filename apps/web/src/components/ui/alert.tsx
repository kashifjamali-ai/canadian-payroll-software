import type { ReactNode } from "react";

type AlertVariant = "info" | "success" | "warning" | "danger";

export function Alert({
  variant = "info",
  title,
  children,
}: {
  variant?: AlertVariant;
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className={`alert alert-${variant}`} role="alert">
      {title ? <strong>{title}</strong> : null}
      <div>{children}</div>
    </div>
  );
}
