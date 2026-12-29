"use client";

import { PROVENANCE_META, type Provenance, type RiskLevel } from "@/lib/schema";

interface ProvenanceBadgeProps {
  provenance: Provenance;
  compact?: boolean;
}

const PROVENANCE_STYLES: Record<Provenance, string> = {
  original_confirmed:
    "bg-confirmed-bg text-confirmed-ink border-confirmed-border",
  original_unclear: "bg-unclear-bg text-unclear-ink border-unclear-border",
  user_clarification: "bg-user-bg text-user-ink border-user-border",
  unresolved: "bg-missing-bg text-missing-ink border-missing-border",
};

const PROVENANCE_DOT: Record<Provenance, string> = {
  original_confirmed: "bg-confirmed-ink",
  original_unclear: "bg-unclear-ink",
  user_clarification: "bg-user-ink",
  unresolved: "bg-missing-ink",
};

export function ProvenanceBadge({
  provenance,
  compact = false,
}: ProvenanceBadgeProps) {
  const meta = PROVENANCE_META[provenance];
  return (
    <span
      title={meta.description}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] whitespace-nowrap ${PROVENANCE_STYLES[provenance]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${PROVENANCE_DOT[provenance]}`}
        aria-hidden="true"
      />
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}

const RISK_STYLES: Record<RiskLevel, string> = {
  high: "bg-[#fceceb] text-[#8e2723] border-[#edc0bc]",
  medium: "bg-[#fdf4dc] text-[#7a4b00] border-[#ebd082]",
  low: "bg-[#eff2f6] text-[#475569] border-[#d3dae4]",
};

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap ${RISK_STYLES[risk]}`}
    >
      {risk} risk
    </span>
  );
}
