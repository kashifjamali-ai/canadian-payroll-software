import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-header";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <AppHeader mode="auth" />
      <main className="main auth-main">{children}</main>
    </div>
  );
}
