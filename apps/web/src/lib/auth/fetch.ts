"use client";

function getCsrfFromCookie() {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|; )wagehub_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

export async function ensureCsrfCookie() {
  await fetch("/api/csrf", { credentials: "same-origin" });
}

export async function apiFetch(input: string, init: RequestInit = {}) {
  const method = (init.method || "GET").toUpperCase();
  const headers = new Headers(init.headers || {});
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (method !== "GET" && method !== "HEAD") {
    if (!getCsrfFromCookie()) {
      await ensureCsrfCookie();
    }
    const csrf = getCsrfFromCookie();
    if (csrf) headers.set("x-csrf-token", csrf);
  }
  return fetch(input, { ...init, headers, credentials: "same-origin" });
}
