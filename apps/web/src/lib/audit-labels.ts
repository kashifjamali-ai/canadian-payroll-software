/**
 * Plain-language labels for audit action keys.
 * Keep the raw action in the data model; never show keys like payroll.wizard_advanced in UI.
 */

const AUDIT_ACTION_LABELS: Record<string, string> = {
  "payroll.wizard_advanced": "Payroll advanced to the next step",
  "payroll.wizard_saved": "Payroll progress saved",
  "payroll.approved": "Payroll approved",
  "payroll.completed": "Payroll completed",
  "payroll.voided": "Payroll voided",
  "payroll.reversed": "Payroll reversal created",
  "payroll.deleted": "Draft payroll deleted",
  "payroll.changes_requested": "Payroll returned for changes",
  "payroll.period_updated": "Pay period dates updated",
  "employee.created": "Employee added",
  "employee.updated": "Employee updated",
  "employee.finalized": "Employee finalized",
  "employee.wizard_step": "Employee setup step saved",
  "employee.activate": "Employee activated",
  "employee.deactivate": "Employee deactivated",
  "employee.terminate": "Employee terminated",
  "employee.missing_banking": "Employee missing banking details",
  "invitation.sent": "Invitation sent",
  "invitation.accepted": "Invitation accepted",
  "invitation.revoked": "Invitation revoked",
  "invitation.resent": "Invitation resent",
  "pay_group.created": "Pay group created",
  "pay_group.updated": "Pay group updated",
  "pay_group.deleted": "Pay group deleted",
  "company.updated": "Company settings updated",
  "auth.login": "Signed in",
  "auth.logout": "Signed out",
  "auth.login_failed": "Sign-in failed",
};

/** Step-aware label when metadata.step is present for wizard advances. */
export function auditActionLabel(
  action: string,
  metadata?: { step?: number | null } | null,
): string {
  if (action === "payroll.wizard_advanced" && metadata?.step != null) {
    return `Payroll advanced to step ${metadata.step}`;
  }
  if (action === "payroll.wizard_saved" && metadata?.step != null) {
    return `Payroll progress saved at step ${metadata.step}`;
  }
  if (AUDIT_ACTION_LABELS[action]) return AUDIT_ACTION_LABELS[action];

  // Fallback: turn payroll.wizard_advanced → "Payroll wizard advanced"
  const cleaned = action
    .replace(/[._]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return action;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}
