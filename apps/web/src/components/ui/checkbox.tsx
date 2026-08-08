"use client";

import type { InputHTMLAttributes, ReactNode } from "react";

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label?: ReactNode;
  /** inline = next to text in a row; block = stacked form row */
  variant?: "inline" | "block";
};

/**
 * Standard checkbox — supporting control next to its label, never full-width.
 * Prefer this over raw `<input type="checkbox">` so size stays consistent.
 */
export function Checkbox({
  label,
  variant = "inline",
  className,
  id,
  ...rest
}: CheckboxProps) {
  const input = (
    <input
      id={id}
      type="checkbox"
      className={["ui-checkbox", className].filter(Boolean).join(" ")}
      {...rest}
    />
  );

  if (label == null) return input;

  return (
    <label
      className={variant === "block" ? "checkbox-label" : "checkbox-inline"}
      htmlFor={id}
    >
      {input}
      <span>{label}</span>
    </label>
  );
}
