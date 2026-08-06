export function getAppBaseUrl() {
  return process.env.APP_BASE_URL || "http://localhost:3000";
}

export function absoluteUrl(pathname: string) {
  const base = getAppBaseUrl().replace(/\/$/, "");
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${base}${path}`;
}
