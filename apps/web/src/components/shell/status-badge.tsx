type Tone = "neutral" | "ok" | "warn" | "danger" | "info";

const TONE_CLASS: Record<Tone, string> = {
  neutral: "badge neutral",
  ok: "badge ok",
  warn: "badge warn",
  danger: "badge danger",
  info: "badge info",
};

export function StatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: Tone;
}) {
  return <span className={TONE_CLASS[tone]}>{label}</span>;
}

export function toneForEmployeeStatus(status: string): Tone {
  switch (status) {
    case "ACTIVE":
      return "ok";
    case "LEAVE":
    case "SEASONAL":
    case "ONBOARDING":
    case "DRAFT":
      return "warn";
    case "TERMINATED":
    case "INACTIVE":
      return "danger";
    default:
      return "neutral";
  }
}

export function toneForPayRunStatus(status: string): Tone {
  switch (status) {
    case "COMPLETED":
    case "APPROVED":
      return "ok";
    case "REVIEW":
    case "ENTER_PAY":
    case "DRAFT":
      return "warn";
    case "VOIDED":
    case "REVERSED":
      return "danger";
    default:
      return "neutral";
  }
}

export function toneForCompanyStatus(status: string): Tone {
  switch (status) {
    case "ACTIVE":
      return "ok";
    case "ONBOARDING":
    case "PROSPECT":
      return "warn";
    case "INACTIVE":
    case "ARCHIVED":
      return "danger";
    default:
      return "neutral";
  }
}
