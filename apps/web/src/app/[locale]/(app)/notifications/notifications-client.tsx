"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/auth/fetch";

type Notification = {
  id: string;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

export function NotificationsPageClient({ locale }: { locale: string }) {
  const t = useTranslations("notifications");
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    fetch("/api/notifications")
      .then((r) => r.json())
      .then((data) => setNotifications(data.notifications || []));
  }, []);

  async function openNotification(id: string, href: string | null) {
    await apiFetch("/api/notifications", {
      method: "POST",
      body: JSON.stringify({ ids: [id] }),
    });
    if (href) router.push(href);
  }

  if (notifications.length === 0) {
    return <p className="muted">{t("empty")}</p>;
  }

  return (
    <ul className="notif-list notif-list-page">
      {notifications.map((n) => (
        <li key={n.id}>
          <button
            type="button"
            className="notif-item"
            data-unread={!n.readAt}
            onClick={() => openNotification(n.id, n.href)}
          >
            <span className="notif-item-title">{n.title}</span>
            <span className="notif-item-body muted">{n.body}</span>
            <span className="notif-item-time muted">
              {new Date(n.createdAt).toLocaleString(locale)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
