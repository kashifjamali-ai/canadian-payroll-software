"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type Align = "start" | "end" | "center";

export type PopoverProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Trigger element — receives ref for positioning. */
  trigger: (props: {
    ref: React.RefObject<HTMLElement | null>;
    open: boolean;
    toggle: () => void;
  }) => ReactNode;
  children: ReactNode;
  /** Preferred horizontal alignment relative to the trigger. */
  align?: Align;
  /** Extra class on the portaled panel. */
  className?: string;
  role?: "menu" | "dialog" | "listbox" | "region";
  /** Max panel width in px (used for clamping). */
  estimatedWidth?: number;
  estimatedHeight?: number;
};

/**
 * Shared portal popover/dropdown.
 * - Renders on document.body (never clipped by overflow:auto ancestors)
 * - Positions from the trigger's getBoundingClientRect
 * - Closes only on outside mousedown, Escape, or caller closing after a selection
 */
export function Popover({
  open,
  onOpenChange,
  trigger,
  children,
  align = "end",
  className,
  role = "menu",
  estimatedWidth = 220,
  estimatedHeight = 180,
}: PopoverProps) {
  const triggerRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [style, setStyle] = useState<CSSProperties | null>(null);

  const place = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const panel = panelRef.current;
    const menuWidth = panel?.offsetWidth || estimatedWidth;
    const menuHeight = panel?.offsetHeight || estimatedHeight;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight + gap + 8 && rect.top > spaceBelow;
    const top = openUp
      ? Math.max(8, rect.top - menuHeight - gap)
      : Math.min(window.innerHeight - menuHeight - 8, rect.bottom + gap);

    let left: number;
    if (align === "start") {
      left = rect.left;
    } else if (align === "center") {
      left = rect.left + rect.width / 2 - menuWidth / 2;
    } else {
      left = rect.right - menuWidth;
    }
    left = Math.min(Math.max(8, left), window.innerWidth - menuWidth - 8);

    setStyle({
      position: "fixed",
      top,
      left,
      right: "auto",
      zIndex: 400,
    });
  }, [align, estimatedHeight, estimatedWidth]);

  useLayoutEffect(() => {
    if (!open) {
      setStyle(null);
      return;
    }
    place();
  }, [open, place, children]);

  useEffect(() => {
    if (!open) return;
    function onDocMouseDown(e: MouseEvent) {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) {
        return;
      }
      onOpenChange(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onOpenChange(false);
    }
    function onReposition() {
      place();
    }
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, onOpenChange, place]);

  const panel =
    open && typeof document !== "undefined" ? (
      <div
        ref={panelRef}
        className={["ui-popover", "card", className].filter(Boolean).join(" ")}
        role={role}
        style={style ?? { position: "fixed", top: -9999, left: -9999, zIndex: 400 }}
      >
        {children}
      </div>
    ) : null;

  return (
    <>
      {trigger({
        ref: triggerRef,
        open,
        toggle: () => onOpenChange(!open),
      })}
      {panel ? createPortal(panel, document.body) : null}
    </>
  );
}
