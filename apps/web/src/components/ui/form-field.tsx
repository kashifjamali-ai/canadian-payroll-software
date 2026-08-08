"use client";

import type { ReactNode } from "react";

/**
 * Label + control + optional helper. Empty help collapses (no reserved gap).
 * Pair alignment when a hint is present is handled by `.form-pair-row` CSS.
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
      {hint ? <div className="form-field-help">{hint}</div> : null}
    </label>
  );
}
