"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";

type ActivityItem = {
  id: string;
  summary: string;
  action: string;
  createdAt: string;
  actor: string | null;
};

export function ActivityTimeline({ limit = 10 }: { limit?: number }) {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/activity")
      .then((r) => r.json())
      .then((data) => setItems((data.items || []).slice(0, limit)))
      .finally(() => setLoading(false));
  }, [limit]);

  if (loading) {
    return (
      <div className="stack">
        <Skeleton height="2.5rem" />
        <Skeleton height="2.5rem" />
      </div>
    );
  }

  if (items.length === 0) {
    return <p className="muted">No recent activity.</p>;
  }

  return (
    <ul className="timeline">
      {items.map((item) => (
        <li key={item.id} className="timeline-item">
          <div className="timeline-dot" />
          <div>
            <strong>{item.summary}</strong>
            <p className="muted timeline-meta">
              {item.actor ? `${item.actor} · ` : ""}
              {new Date(item.createdAt).toLocaleString()}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
