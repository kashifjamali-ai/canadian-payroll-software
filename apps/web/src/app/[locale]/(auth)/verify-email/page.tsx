import { Suspense } from "react";
import { VerifyEmailClient } from "./verify-client";

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="card">Loading…</div>}>
      <VerifyEmailClient />
    </Suspense>
  );
}
