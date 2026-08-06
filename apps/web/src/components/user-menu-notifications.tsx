"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";

type Notification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

export function NotificationsBell() {
  const t = useTranslations("notifications");
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  function load() {
    fetch("/api/notifications")
      .then((r) => r.json())
      .then((data) => {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      })
      .catch(() => {});
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  async function markRead(id: string, href: string | null) {
    await apiFetch("/api/notifications", {
      method: "POST",
      body: JSON.stringify({ ids: [id] }),
    });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)),
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    setOpen(false);
    if (href) router.push(href);
  }

  async function markAllRead() {
    await apiFetch("/api/notifications", {
      method: "POST",
      body: JSON.stringify({ all: true }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
    setUnreadCount(0);
  }

  return (
    <div className="notif-center" ref={panelRef}>
      <button
        type="button"
        className="notif-bell"
        title={t("title")}
        aria-label={t("title")}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        🔔
        {unreadCount > 0 ? <span className="notif-badge">{unreadCount}</span> : null}
      </button>

      {open ? (
        <div className="notif-panel card stack">
          <div className="notif-panel-header">
            <strong>{t("title")}</strong>
            <div className="quick-actions">
              {unreadCount > 0 ? (
                <button type="button" className="button-link" onClick={markAllRead}>
                  {t("markAllRead")}
                </button>
              ) : null}
              <Link href="/notifications" className="button-link" onClick={() => setOpen(false)}>
                {t("viewAll")}
              </Link>
            </div>
          </div>

          {notifications.length === 0 ? (
            <p className="muted">{t("empty")}</p>
          ) : (
            <ul className="notif-list">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className="notif-item"
                    data-unread={!n.readAt}
                    onClick={() => markRead(n.id, n.href)}
                  >
                    <span className="notif-item-title">{n.title}</span>
                    <span className="notif-item-body muted">{n.body}</span>
                    <span className="notif-item-time muted">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
