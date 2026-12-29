"use client";

import { useEffect, useMemo, useRef } from "react";
import { Lock } from "lucide-react";
import { buildHighlightSegments } from "@/lib/evidence";
import type { ValidatedConfirmedItem, ValidatedUnclearItem } from "@/lib/schema";

interface EvidenceRailProps {
  originalRequest: string;
  confirmed: ValidatedConfirmedItem[];
  unclear: ValidatedUnclearItem[];
  activeFindingId: string | null;
  onSelectFinding: (id: string | null) => void;
  title?: string;
}

export function EvidenceRail({
  originalRequest,
  confirmed,
  unclear,
  activeFindingId,
  onSelectFinding,
  title = "Original client request",
}: EvidenceRailProps) {
  const segments = useMemo(
    () => buildHighlightSegments(originalRequest, confirmed, unclear),
    [originalRequest, confirmed, unclear]
  );

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeFindingId || !containerRef.current) return;
    const match = containerRef.current.querySelector<HTMLElement>(
      `[data-finding-ids~="${activeFindingId}"]`
    );
    if (match) {
      match.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeFindingId]);

  const activeItemLabel = useMemo(() => {
    if (!activeFindingId) return null;
    const c = confirmed.find((item) => item.id === activeFindingId);
    if (c) {
      return {
        label: c.item,
        kind: "confirmed" as const,
        span: `${c.evidenceSpan.start}–${c.evidenceSpan.end}`,
      };
    }
    const u = unclear.find((item) => item.id === activeFindingId);
    if (u) {
      return {
        label: u.item,
        kind: "unclear" as const,
        span: `${u.evidenceSpan.start}–${u.evidenceSpan.end}`,
      };
    }
    return null;
  }, [activeFindingId, confirmed, unclear]);

  return (
    <aside
      aria-label="Original client request evidence panel"
      className="paper-sheet flex flex-col rounded-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-subtle px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-muted">
            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
            Unchanged source
          </span>
        </div>
        <span className="font-mono text-[11px] text-ink-soft">
          {originalRequest.length} chars
        </span>
      </div>

      <div
        ref={containerRef}
        className="max-h-[420px] overflow-y-auto px-5 py-5 text-[15px] leading-[1.75] text-ink whitespace-pre-wrap"
      >
        {segments.map((seg) => {
          const isHighlighted = seg.findingIds.length > 0;
          if (!isHighlighted) {
            return <span key={`${seg.start}-${seg.end}`}>{seg.text}</span>;
          }

          const isActive =
            activeFindingId !== null && seg.findingIds.includes(activeFindingId);
          const hasConfirmed = seg.confirmedIds.length > 0;
          const hasUnclear = seg.unclearIds.length > 0;

          // When overlapping spans occur, highlight based on active item first.
          const useUnclearColor =
            isActive && activeFindingId
              ? seg.unclearIds.includes(activeFindingId) &&
                !seg.confirmedIds.includes(activeFindingId)
              : hasUnclear && !hasConfirmed;

          const baseClass = useUnclearColor
            ? "bg-unclear-bg text-ink border-b-2 border-unclear-border hover:bg-unclear-mark"
            : "bg-confirmed-bg text-ink border-b-2 border-confirmed-border hover:bg-confirmed-mark";

          const activeClass = useUnclearColor
            ? "bg-unclear-mark ring-2 ring-unclear-ink/40"
            : "bg-confirmed-mark ring-2 ring-confirmed-ink/40";

          const primaryId =
            isActive && activeFindingId
              ? activeFindingId
              : seg.unclearIds[0] ?? seg.confirmedIds[0];

          return (
            <mark
              key={`${seg.start}-${seg.end}`}
              data-finding-ids={seg.findingIds.join(" ")}
              role="button"
              tabIndex={0}
              onClick={() =>
                onSelectFinding(isActive ? null : (primaryId ?? null))
              }
              onMouseEnter={() => {
                if (primaryId) onSelectFinding(primaryId);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectFinding(isActive ? null : (primaryId ?? null));
                }
              }}
              className={`cursor-pointer rounded-[3px] px-0.5 py-0.5 transition-colors ${baseClass} ${
                isActive ? activeClass : ""
              }`}
              title="Click to inspect linked finding"
            >
              {seg.text}
            </mark>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-subtle/50 px-5 py-3 text-[11px] text-ink-muted rounded-b-xl">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-confirmed-border bg-confirmed-mark" />
            Verified confirmed quote
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-unclear-border bg-unclear-mark" />
            Verified unclear phrase
          </span>
        </div>
        {activeItemLabel ? (
          <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink">
            {activeItemLabel.label} · chars {activeItemLabel.span}
          </span>
        ) : (
          <span className="text-[11px] text-ink-soft">
            Hover or click a finding to highlight source text
          </span>
        )}
      </div>
    </aside>
  );
}
