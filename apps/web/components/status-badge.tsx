import type { ConfidenceLevel, GeneratedAnswerStatus, SensitivityLevel } from "@lamar/core";

const confidenceClassName: Record<ConfidenceLevel, string> = {
  high: "border-emerald-200 bg-emerald-50 text-emerald-800",
  medium: "border-amber-200 bg-amber-50 text-amber-800",
  low: "border-rose-200 bg-rose-50 text-rose-800"
};

const sensitivityClassName: Record<SensitivityLevel, string> = {
  normal: "border-slate-200 bg-white text-slate-700",
  sensitive: "border-rose-200 bg-rose-50 text-rose-800"
};

const statusClassName: Record<GeneratedAnswerStatus, string> = {
  draft_ready: "border-sky-200 bg-sky-50 text-sky-800",
  needs_user_input: "border-rose-200 bg-rose-50 text-rose-800",
  requires_user_review: "border-amber-200 bg-amber-50 text-amber-800",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-800"
};

const statusLabel: Record<GeneratedAnswerStatus, string> = {
  draft_ready: "Draft",
  needs_user_input: "Needs user input",
  requires_user_review: "Requires review",
  approved: "Approved"
};

type BadgeProps = {
  children: React.ReactNode;
  className: string;
};

function Badge({ children, className }: BadgeProps) {
  return (
    <span className={`inline-flex min-h-7 items-center rounded-md border px-2.5 text-xs font-medium ${className}`}>
      {children}
    </span>
  );
}

export function ConfidenceBadge({ confidence }: { confidence: ConfidenceLevel }) {
  return <Badge className={confidenceClassName[confidence]}>{confidence[0].toUpperCase() + confidence.slice(1)} confidence</Badge>;
}

export function SensitivityBadge({ sensitivity }: { sensitivity: SensitivityLevel }) {
  return <Badge className={sensitivityClassName[sensitivity]}>{sensitivity === "sensitive" ? "Sensitive" : "Normal"}</Badge>;
}

export function ReviewStatusBadge({ status }: { status: GeneratedAnswerStatus }) {
  return <Badge className={statusClassName[status]}>{statusLabel[status]}</Badge>;
}
