"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";
import { NotificationsBell } from "./user-menu-notifications";

export function UserMenu({
  firstName,
  email,
}: {
  firstName: string;
  email: string;
}) {
  const t = useTranslations("auth");
  const tProfile = useTranslations("profile");
  const tAccount = useTranslations("accountMenu");
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  async function logout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="account-menu-wrap" ref={menuRef}>
      <NotificationsBell />
      <button
        type="button"
        className="account-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="account-avatar" aria-hidden>
          {firstName.charAt(0).toUpperCase()}
        </span>
        <span className="account-trigger-text">
          <strong>{firstName}</strong>
          <span className="muted account-email">{email}</span>
        </span>
        <span className="account-chevron" aria-hidden>
          ▾
        </span>
      </button>

      {open ? (
        <div className="account-dropdown card" role="menu">
          <Link
            href="/account/profile"
            className="account-dropdown-item"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            {tAccount("profile")}
          </Link>
          <Link
            href="/account/security"
            className="account-dropdown-item"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            {tAccount("security")}
          </Link>
          <hr className="account-dropdown-divider" />
          <button
            type="button"
            className="account-dropdown-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void logout();
            }}
          >
            {t("logout")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
