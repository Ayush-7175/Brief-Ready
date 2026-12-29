"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { AnalysisResult, UserClarification } from "@/lib/schema";
import { EvidenceRail } from "./EvidenceRail";
import MagicBento, { type MagicBentoItem } from "./MagicBento";
import { ProvenanceBadge, RiskBadge } from "./ProvenanceBadge";

interface AnalysisViewProps {
  analysis: AnalysisResult;
  clarifications: UserClarification[];
  activeFindingId: string | null;
  onSelectFinding: (id: string | null) => void;
  onBackToInput: () => void;
  onContinueToBrief: () => void;
}

export function AnalysisView({
  analysis,
  clarifications,
  activeFindingId,
  onSelectFinding,
  onBackToInput,
  onContinueToBrief,
}: AnalysisViewProps) {
  const [showRejected, setShowRejected] = useState(false);

  const clarificationMap = useMemo(
    () => new Map(clarifications.map((c) => [c.targetItemId, c])),
    [clarifications]
  );

  const { validationStats, unverifiedFindings } = analysis;

  const columnItems = useMemo<MagicBentoItem[]>(
    () => [
      {
        id: "col-confirmed",
        selectable: true,
        content: (
          <section
            aria-label="Original-source confirmed requirements"
            className="flex h-full flex-col"
          >
            <div className="mb-3 flex items-center justify-between border-b border-confirmed-border/80 pb-2.5">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-confirmed-ink" aria-hidden="true" />
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-confirmed-ink">
                  Confirmed
                </h2>
              </div>
              <span className="rounded-full bg-confirmed-bg px-2 py-0.5 font-mono text-[11px] font-semibold text-confirmed-ink">
                {analysis.confirmed.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {analysis.confirmed.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line px-3 py-4 text-xs text-ink-soft">
                  No requirements had a verified explicit quote in the original
                  request.
                </p>
              ) : (
                analysis.confirmed.map((item) => {
                  const isActive = activeFindingId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectFinding(isActive ? null : item.id)}
                      onMouseEnter={() => onSelectFinding(item.id)}
                      className={`w-full rounded-xl border p-3 text-left transition-all ${
                        isActive
                          ? "border-confirmed-ink bg-confirmed-bg/70 ring-2 ring-confirmed-ink/20"
                          : "border-line bg-paper/90 hover:border-confirmed-border hover:bg-confirmed-bg/35"
                      }`}
                    >
                      <span className="block text-[13px] font-semibold leading-snug text-ink">
                        {item.item}
                      </span>
                      {item.detail && (
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          {item.detail}
                        </p>
                      )}
                      <div className="mt-2.5 rounded-lg border border-confirmed-border/80 bg-confirmed-bg px-2.5 py-1.5">
                        <p className="font-mono text-[11px] leading-snug text-confirmed-ink">
                          &ldquo;{item.evidence}&rdquo;
                        </p>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <ProvenanceBadge provenance="original_confirmed" compact />
                        <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-ink-soft">
                          {item.evidenceSpan.start}–{item.evidenceSpan.end}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>
        ),
      },
      {
        id: "col-unclear",
        selectable: true,
        content: (
          <section
            aria-label="Original-source unclear statements"
            className="flex h-full flex-col"
          >
            <div className="mb-3 flex items-center justify-between border-b border-unclear-border/90 pb-2.5">
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-unclear-ink" aria-hidden="true" />
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-unclear-ink">
                  Unclear
                </h2>
              </div>
              <span className="rounded-full bg-unclear-bg px-2 py-0.5 font-mono text-[11px] font-semibold text-unclear-ink">
                {analysis.unclear.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {analysis.unclear.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line px-3 py-4 text-xs text-ink-soft">
                  No ambiguous phrases were flagged in the original request.
                </p>
              ) : (
                analysis.unclear.map((item) => {
                  const isActive = activeFindingId === item.id;
                  const userAnswer = clarificationMap.get(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectFinding(isActive ? null : item.id)}
                      onMouseEnter={() => onSelectFinding(item.id)}
                      className={`w-full rounded-xl border p-3 text-left transition-all ${
                        isActive
                          ? "border-unclear-ink bg-unclear-bg/70 ring-2 ring-unclear-ink/20"
                          : "border-line bg-paper/90 hover:border-unclear-border hover:bg-unclear-bg/35"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-1.5">
                        <span className="text-[13px] font-semibold leading-snug text-ink">
                          {item.item}
                        </span>
                        <RiskBadge risk={item.risk} />
                      </div>
                      <div className="mt-2 rounded-lg border border-unclear-border/80 bg-unclear-bg px-2.5 py-1.5">
                        <p className="font-mono text-[11px] leading-snug text-unclear-ink">
                          &ldquo;{item.evidence}&rdquo;
                        </p>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                        {item.reason}
                      </p>
                      {userAnswer && (
                        <div className="mt-2 rounded-md border border-user-border bg-user-bg px-2.5 py-1.5 text-[11px] text-user-ink">
                          <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.06em]">
                            User clarification:
                          </span>{" "}
                          {userAnswer.answer}
                        </div>
                      )}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <ProvenanceBadge provenance="original_unclear" compact />
                        <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-ink-soft">
                          {item.evidenceSpan.start}–{item.evidenceSpan.end}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>
        ),
      },
      {
        id: "col-missing",
        selectable: true,
        content: (
          <section
            aria-label="Missing decisions"
            className="flex h-full flex-col"
          >
            <div className="mb-3 flex items-center justify-between border-b border-missing-border/90 pb-2.5">
              <div className="flex items-center gap-1.5">
                <HelpCircle className="h-4 w-4 text-missing-ink" aria-hidden="true" />
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-missing-ink">
                  Missing
                </h2>
              </div>
              <span className="rounded-full bg-missing-bg px-2 py-0.5 font-mono text-[11px] font-semibold text-missing-ink">
                {analysis.missing.length}
              </span>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] leading-relaxed text-ink-soft">
                Missing does not mean required. These items were not settled in
                the message — ask instead of silently adding them.
              </p>

              {analysis.missing.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line px-3 py-4 text-xs text-ink-soft">
                  No major missing decisions flagged.
                </p>
              ) : (
                analysis.missing.map((item) => {
                  const userAnswer = clarificationMap.get(item.id);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-line bg-paper/90 p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-1.5">
                        <span className="text-[13px] font-semibold leading-snug text-ink">
                          {item.item}
                        </span>
                        <RiskBadge risk={item.risk} />
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                        {item.reason}
                      </p>
                      <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.05em] text-ink-soft">
                        No quote — absent from original text
                      </p>
                      {userAnswer ? (
                        <div className="mt-2 rounded-md border border-user-border bg-user-bg px-2.5 py-1.5 text-[11px] text-user-ink">
                          <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.06em]">
                            User clarification:
                          </span>{" "}
                          {userAnswer.answer}
                        </div>
                      ) : (
                        <div className="mt-2">
                          <ProvenanceBadge provenance="unresolved" compact />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        ),
      },
    ],
    [activeFindingId, analysis.confirmed, analysis.missing, analysis.unclear, clarificationMap, onSelectFinding]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-accent">
            Step 2 · Requirement &amp; evidence audit
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-medium tracking-[-0.015em] text-ink sm:text-[34px]">
            Requirement analysis
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Every Confirmed and Unclear finding is deterministically linked to an
            exact span in the original request. Missing decisions never invent quotes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToInput}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-paper px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Edit request
          </button>
          <button
            type="button"
            onClick={onContinueToBrief}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover transition-colors"
          >
            Open editable brief
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Deterministic validation summary bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-paper px-4 py-3 text-xs shadow-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <ShieldCheck className="h-4 w-4 text-confirmed-ink" aria-hidden="true" />
            Evidence check passed:
          </span>
          <span className="font-medium text-confirmed-ink">
            {validationStats.verifiedConfirmed} confirmed verified
          </span>
          <span className="font-medium text-unclear-ink">
            {validationStats.verifiedUnclear} unclear verified
          </span>
          <span className="font-medium text-missing-ink">
            {validationStats.totalMissing} missing decisions
          </span>
          {clarifications.length > 0 && (
            <span className="font-medium text-user-ink">
              {clarifications.length} user clarification{clarifications.length === 1 ? "" : "s"} recorded
            </span>
          )}
        </div>

        {unverifiedFindings.length > 0 && (
          <button
            type="button"
            onClick={() => setShowRejected((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-missing-border bg-missing-bg px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-missing-ink"
          >
            <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            {unverifiedFindings.length} unverified AI quote
            {unverifiedFindings.length === 1 ? "" : "s"} blocked
            {showRejected ? (
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {showRejected && unverifiedFindings.length > 0 && (
        <div className="mb-6 rounded-xl border border-missing-border bg-missing-bg/70 p-4 text-sm">
          <p className="font-semibold text-missing-ink">
            Blocked unverified AI findings
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">
            Our deterministic validator rejected these proposed quotes because they
            did not occur verbatim in the original client request. They are excluded
            from confirmed deliverables and never shown as verified evidence.
          </p>
          <ul className="mt-3 space-y-2">
            {unverifiedFindings.map((u) => (
              <li
                key={u.id}
                className="rounded-lg border border-missing-border bg-paper px-3 py-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{u.item}</span>
                  <span className="font-mono text-[10px] uppercase text-missing-ink">
                    proposed as {u.proposedType} · rejected
                  </span>
                </div>
                <p className="mt-1 text-ink-muted">
                  Proposed quote:{" "}
                  <span className="font-mono text-ink">
                    &ldquo;{u.proposedEvidence}&rdquo;
                  </span>
                </p>
                <p className="mt-0.5 text-missing-ink">{u.rejectionReason}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Main split workspace: sticky EvidenceRail + MagicBento 3-column grid */}
      <div className="grid gap-5 lg:grid-cols-[minmax(300px,360px)_1fr] lg:items-start">
        <div className="lg:sticky lg:top-20">
          <EvidenceRail
            originalRequest={analysis.originalRequest}
            confirmed={analysis.confirmed}
            unclear={analysis.unclear}
            activeFindingId={activeFindingId}
            onSelectFinding={onSelectFinding}
          />
          <p className="mt-3 px-1 text-[11px] leading-relaxed text-ink-soft">
            {analysis.provider.mode === "sample"
              ? "Offline sample fixture preview — quotes are still validated verbatim by the app."
              : `Analyzed via ${analysis.provider.name} (${analysis.provider.model}). User clarifications never alter this source panel.`}
          </p>
        </div>

        <MagicBento
          items={columnItems}
          columns={3}
          autoRows="auto"
          gap={12}
          radius={20}
          theme="light"
          glowColor="#1d4e89"
          enableBorderGlow
          enableSpotlight
          spotlightRadius={300}
          clickEffect
          textAutoHide={false}
          intro
        />
      </div>
    </div>
  );
}
