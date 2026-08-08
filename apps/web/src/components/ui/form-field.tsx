"use client";

import type { ReactNode } from "react";

/**
 * Label + control + reserved helper slot so 2-column form rows stay aligned
 * when only one side has hint/validation text.
 */
export function FormField({
  label,
  children,
  hint,
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <label className={["form-field", className].filter(Boolean).join(" ")}>
      <span className="form-field-label">{label}</span>
      <div className="form-field-control">{children}</div>
      <div className="form-field-help">{hint}</div>
    </label>
  );
}
