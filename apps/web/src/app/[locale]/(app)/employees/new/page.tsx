import { Suspense } from "react";
import { EmployeeWizardClient } from "./employee-wizard-client";

export default function NewEmployeePage() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <EmployeeWizardClient />
    </Suspense>
  );
}
