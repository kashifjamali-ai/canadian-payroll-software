import { PayRunStatus } from "@prisma/client";

/**
 * Product / domain payroll statuses (API + UI).
 * Database may still store legacy Prisma enum values; map at the domain boundary.
 *
 * See docs/payroll-status-mapping.md
 */
export const DOMAIN_PAY_RUN_STATUSES = [
  "DRAFT",
  "ENTER_PAY",
  "REVIEW",
  "APPROVED",
  "COMPLETED",
  "VOIDED",
  "REVERSED",
  "ADJUSTMENT",
] as const;

export type DomainPayRunStatus = (typeof DOMAIN_PAY_RUN_STATUSES)[number];

export type DomainStatusInfo = {
  status: DomainPayRunStatus;
  /** True when DB still has legacy PAID with no real payment event semantics. */
  legacyMockPaid: boolean;
  /** Underlying Prisma enum value for persistence. */
  dbStatus: PayRunStatus;
};

/** Map DB enum → approved product vocabulary. Never expose HOURS_ENTRY / FINALIZED / PAID to customers. */
export function toDomainPayRunStatus(db: PayRunStatus): DomainStatusInfo {
  switch (db) {
    case PayRunStatus.DRAFT:
      return { status: "DRAFT", legacyMockPaid: false, dbStatus: db };
    case PayRunStatus.HOURS_ENTRY:
    case PayRunStatus.PREVIEW:
      return { status: "ENTER_PAY", legacyMockPaid: false, dbStatus: db };
    case PayRunStatus.REVIEW:
      return { status: "REVIEW", legacyMockPaid: false, dbStatus: db };
    case PayRunStatus.APPROVED:
    case PayRunStatus.PROCESSING:
      return { status: "APPROVED", legacyMockPaid: false, dbStatus: db };
    case PayRunStatus.FINALIZED:
      return { status: "COMPLETED", legacyMockPaid: false, dbStatus: db };
    case PayRunStatus.PAID:
      // Legacy mock "paid" — treat as completed workflow lock, not a real deposit.
      return { status: "COMPLETED", legacyMockPaid: true, dbStatus: db };
    case PayRunStatus.VOID:
      return { status: "VOIDED", legacyMockPaid: false, dbStatus: db };
    case PayRunStatus.REVERSED:
      return { status: "REVERSED", legacyMockPaid: false, dbStatus: db };
    default:
      return { status: "DRAFT", legacyMockPaid: false, dbStatus: db };
  }
}

/** Preferred DB value when writing a domain status (additive; no destructive rename). */
export function toDbPayRunStatus(domain: DomainPayRunStatus): PayRunStatus {
  switch (domain) {
    case "DRAFT":
      return PayRunStatus.DRAFT;
    case "ENTER_PAY":
      return PayRunStatus.HOURS_ENTRY;
    case "REVIEW":
      return PayRunStatus.REVIEW;
    case "APPROVED":
      return PayRunStatus.APPROVED;
    case "COMPLETED":
      return PayRunStatus.FINALIZED;
    case "VOIDED":
      return PayRunStatus.VOID;
    case "REVERSED":
      return PayRunStatus.REVERSED;
    case "ADJUSTMENT":
      // Adjustment runs use PayRunKind; status follows normal workflow once created.
      return PayRunStatus.DRAFT;
    default:
      return PayRunStatus.DRAFT;
  }
}

export function isEditablePayRunStatus(db: PayRunStatus): boolean {
  const domain = toDomainPayRunStatus(db).status;
  return domain === "DRAFT" || domain === "ENTER_PAY";
}

export function isImmutablePayRunStatus(db: PayRunStatus): boolean {
  const domain = toDomainPayRunStatus(db).status;
  // APPROVED/COMPLETED are locked; corrections use new runs only (Stage F).
  return (
    domain === "APPROVED" ||
    domain === "COMPLETED" ||
    domain === "VOIDED" ||
    domain === "REVERSED"
  );
}

export function customerStepFromDomain(status: DomainPayRunStatus): "enter" | "review" | "complete" {
  if (status === "REVIEW") return "review";
  if (status === "APPROVED" || status === "COMPLETED") return "complete";
  return "enter";
}
