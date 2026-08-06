"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";

type EmailSummary = {
  id: string;
  toEmail: string;
  subject: string;
  createdAt: string;
  actionUrl: string | null;
};

type EmailDetail = EmailSummary & { bodyText: string };

export function DevEmailsClient() {
  const t = useTranslations("devEmail");
  const [messages, setMessages] = useState<EmailSummary[]>([]);
  const [selected, setSelected] = useState<EmailDetail | null>(null);

  useEffect(() => {
    fetch("/api/dev/emails")
      .then((r) => r.json())
      .then((data) => setMessages(data.messages || []));
  }, []);

  async function openDetail(id: string) {
    const response = await fetch(`/api/dev/emails/${id}`);
    const data = await response.json();
    setSelected(data.message);
  }

  return (
    <div className="settings-grid">
      <section className="card stack">
        <h1>{t("title")}</h1>
        <p className="muted">{t("subtitle")}</p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t("to")}</th>
                <th>{t("subject")}</th>
                <th>{t("created")}</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((m) => (
                <tr key={m.id}>
                  <td>{m.toEmail}</td>
                  <td>
                    <button type="button" className="button-link" onClick={() => openDetail(m.id)}>
                      {m.subject}
                    </button>
                  </td>
                  <td>{new Date(m.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {selected ? (
        <section className="card stack">
          <h2>{selected.subject}</h2>
          <p className="muted">
            {t("to")}: {selected.toEmail}
          </p>
          <pre style={{ whiteSpace: "pre-wrap" }}>{selected.bodyText}</pre>
          {selected.actionUrl ? (
            <Link href={selected.actionUrl} className="button-primary">
              {t("openActionUrl")}
            </Link>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
