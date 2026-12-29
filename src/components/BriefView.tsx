"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import {
  buildDeliverablesChecklist,
  buildPrioritizedQuestions,
  formatBriefAsMarkdown,
  formatQuestionsForClient,
} from "@/lib/brief";
import type { AnalysisResult, QuestionEntry, UserClarification } from "@/lib/schema";
import { EvidenceRail } from "./EvidenceRail";
import MagicBento, { type MagicBentoItem } from "./MagicBento";
import { ProvenanceBadge, RiskBadge } from "./ProvenanceBadge";

interface BriefViewProps {
  analysis: AnalysisResult;
  editedOverview: string;
  onChangeOverview: (val: string) => void;
  clarifications: UserClarification[];
  onSaveClarification: (entry: QuestionEntry, answer: string) => void;
  onRemoveClarification: (targetItemId: string) => void;
  onReanalyzeWithAI: () => void;
  isReanalyzing: boolean;
  reanalyzeError: string | null;
  canUseLiveAI: boolean;
  activeFindingId: string | null;
  onSelectFinding: (id: string | null) => void;
  onBackToAnalysis: () => void;
}

export function BriefView({
  analysis,
  editedOverview,
  onChangeOverview,
  clarifications,
  onSaveClarification,
  onRemoveClarification,
  onReanalyzeWithAI,
  isReanalyzing,
  reanalyzeError,
  canUseLiveAI,
  activeFindingId,
  onSelectFinding,
  onBackToAnalysis,
}: BriefViewProps) {
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<"brief" | "questions" | null>(null);
  const [showEvidenceDrawer, setShowEvidenceDrawer] = useState(false);

  const questions = useMemo(
    () => buildPrioritizedQuestions(analysis, clarifications),
    [analysis, clarifications]
  );

  const deliverables = useMemo(
    () => buildDeliverablesChecklist(analysis, clarifications),
    [analysis, clarifications]
  );

  const confirmedLines = deliverables.filter(
    (d) => d.provenance === "original_confirmed"
  );
  const userLines = deliverables.filter(
    (d) => d.provenance === "user_clarification"
  );
  const unresolvedLines = deliverables.filter(
    (d) => d.provenance === "unresolved" || d.provenance === "original_unclear"
  );

  const openQuestionsCount = questions.filter((q) => q.status === "open").length;

  async function copyText(text: string, type: "brief" | "questions") {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2200);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2200);
    }
  }

  function handleSave(entry: QuestionEntry) {
    const raw = (draftAnswers[entry.targetItemId] ?? "").trim();
    if (!raw) return;
    onSaveClarification(entry, raw);
    setEditingQuestionId(null);
    setDraftAnswers((prev) => ({ ...prev, [entry.targetItemId]: "" }));
  }

  const bentoItems = useMemo<MagicBentoItem[]>(
    () => [
      {
        id: "brief-document",
        colSpan: 2,
        selectable: true,
        content: (
          <article className="flex h-full flex-col sm:p-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
              <h2 className="font-editorial text-2xl font-medium text-ink">
                Project brief draft
              </h2>
              <div className="flex flex-wrap gap-1.5">
                <ProvenanceBadge provenance="original_confirmed" compact />
                <ProvenanceBadge provenance="user_clarification" compact />
                <ProvenanceBadge provenance="unresolved" compact />
              </div>
            </div>

            {/* Editable Project Overview */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="brief-overview-editor"
                  className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted"
                >
                  Project overview (editable)
                </label>
                {editedOverview !== analysis.projectOverview && (
                  <button
                    type="button"
                    onClick={() => onChangeOverview(analysis.projectOverview)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset to draft
                  </button>
                )}
              </div>
              <textarea
                id="brief-overview-editor"
                value={editedOverview}
                onChange={(e) => onChangeOverview(e.target.value)}
                rows={3}
                className="w-full resize-y rounded-xl border border-line bg-canvas/55 px-3.5 py-2.5 text-[14.5px] leading-[1.6] text-ink focus:border-accent focus:bg-paper focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
            </div>

            {/* Deliverables Checklist grouped strictly by provenance */}
            <div className="mt-7 space-y-5">
              <h3 className="font-editorial text-xl font-medium text-ink">
                Deliverables &amp; scope status
              </h3>

              {/* Group 1: Original-source confirmed */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <ProvenanceBadge provenance="original_confirmed" />
                  <span className="font-mono text-[11px] text-ink-soft">
                    {confirmedLines.length} item{confirmedLines.length === 1 ? "" : "s"}
                  </span>
                </div>
                {confirmedLines.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-line px-3.5 py-3 text-xs text-ink-soft">
                    No deliverables explicitly confirmed in the original request.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {confirmedLines.map((line) => (
                      <li
                        key={line.id}
                        className="flex items-start gap-2.5 rounded-xl border border-confirmed-border/75 bg-confirmed-bg/45 px-3.5 py-2.5"
                      >
                        <CheckSquare
                          className="mt-0.5 h-4 w-4 shrink-0 text-confirmed-ink"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-ink">{line.label}</p>
                          {line.evidenceQuote && (
                            <p className="mt-0.5 font-mono text-[11px] text-confirmed-ink">
                              Quote: &ldquo;{line.evidenceQuote}&rdquo;
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Group 2: User clarifications (separate provenance!) */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <ProvenanceBadge provenance="user_clarification" />
                  <span className="font-mono text-[11px] text-ink-soft">
                    {userLines.length} item{userLines.length === 1 ? "" : "s"}
                  </span>
                </div>
                {userLines.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-line px-3.5 py-3 text-xs text-ink-soft">
                    Answer open questions on the right to add user clarifications
                    here. They stay clearly marked as added by you — not from the
                    original client email.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {userLines.map((line) => (
                      <li
                        key={line.id}
                        className="flex items-start gap-2.5 rounded-xl border border-user-border/85 bg-user-bg/65 px-3.5 py-2.5"
                      >
                        <CheckSquare
                          className="mt-0.5 h-4 w-4 shrink-0 text-user-ink"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-ink">
                            {line.label}:{" "}
                            <span className="font-normal text-user-ink">
                              {line.clarificationAnswer}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[11px] text-ink-muted">
                            Confirmed by you after reviewing the request
                            {line.evidenceQuote
                              ? ` (original wording was "${line.evidenceQuote}")`
                              : " (not mentioned in the original message)"}
                            .
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Group 3: Still unresolved */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <ProvenanceBadge provenance="unresolved" />
                  <span className="font-mono text-[11px] text-ink-soft">
                    {unresolvedLines.length} item{unresolvedLines.length === 1 ? "" : "s"}
                  </span>
                </div>
                {unresolvedLines.length === 0 ? (
                  <p className="rounded-lg border border-confirmed-border/60 bg-confirmed-bg/40 px-3.5 py-3 text-xs text-confirmed-ink">
                    Every identified open question has a user clarification recorded.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {unresolvedLines.map((line) => (
                      <li
                        key={line.id}
                        className="flex items-start gap-2.5 rounded-xl border border-line bg-canvas/55 px-3.5 py-2.5"
                      >
                        <Square
                          className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm text-ink">{line.label}</p>
                          <p className="mt-0.5 text-[11px] text-ink-soft">
                            {line.provenance === "original_unclear" && line.evidenceQuote
                              ? `Original-source unclear ("${line.evidenceQuote}") — awaiting concrete definition.`
                              : "Missing decision — do not assume this is in scope until confirmed."}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Collapsible unchanged original client request */}
            <div className="mt-7 border-t border-line pt-5">
              <button
                type="button"
                onClick={() => setShowEvidenceDrawer((prev) => !prev)}
                className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-ink-muted hover:text-ink"
              >
                <span className="font-mono uppercase tracking-[0.08em]">
                  Original client request (unchanged source)
                </span>
                {showEvidenceDrawer ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {showEvidenceDrawer && (
                <div className="mt-3">
                  <EvidenceRail
                    originalRequest={analysis.originalRequest}
                    confirmed={analysis.confirmed}
                    unclear={analysis.unclear}
                    activeFindingId={activeFindingId}
                    onSelectFinding={onSelectFinding}
                  />
                </div>
              )}
            </div>
          </article>
        ),
      },
      {
        id: "client-questions",
        colSpan: 1,
        selectable: true,
        content: (
          <aside aria-label="Prioritized client questions" className="flex h-full flex-col">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3.5">
              <div>
                <h2 className="font-editorial text-xl font-medium text-ink">
                  Ask the client
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Prioritized by impact on scope, timeline, cost, or architecture.
                </p>
              </div>
              <span className="rounded-full border border-line bg-subtle px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                {openQuestionsCount} open
              </span>
            </div>

            <div className="mt-4 max-h-[620px] flex-1 space-y-2.5 overflow-y-auto pr-1">
              {questions.map((q) => {
                const isEditing = editingQuestionId === q.targetItemId;
                const draftValue =
                  draftAnswers[q.targetItemId] ?? q.clarification?.answer ?? "";

                return (
                  <div
                    key={q.targetItemId}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      q.status === "answered"
                        ? "border-user-border bg-user-bg/45"
                        : "border-line bg-paper/90"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                        {q.item}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <RiskBadge risk={q.risk} />
                        {q.status === "answered" && (
                          <ProvenanceBadge provenance="user_clarification" compact />
                        )}
                      </div>
                    </div>

                    <p className="mt-2 text-[13.5px] font-medium leading-snug text-ink">
                      {q.question}
                    </p>

                    <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft">
                      <span className="font-medium text-ink-muted">Why it matters:</span>{" "}
                      {q.riskRationale}
                    </p>

                    {q.status === "answered" && !isEditing && q.clarification && (
                      <div className="mt-3 rounded-lg border border-user-border bg-paper px-3 py-2">
                        <p className="text-xs text-ink">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-user-ink">
                            Your answer:
                          </span>{" "}
                          {q.clarification.answer}
                        </p>
                        <div className="mt-2 flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuestionId(q.targetItemId);
                              setDraftAnswers((prev) => ({
                                ...prev,
                                [q.targetItemId]: q.clarification?.answer ?? "",
                              }));
                            }}
                            className="text-[11px] font-medium text-accent hover:underline"
                          >
                            Edit answer
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveClarification(q.targetItemId)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-missing-ink hover:underline"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Clear
                          </button>
                        </div>
                      </div>
                    )}

                    {q.status === "open" && !isEditing && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingQuestionId(q.targetItemId);
                          setDraftAnswers((prev) => ({
                            ...prev,
                            [q.targetItemId]: "",
                          }));
                        }}
                        className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        Record client answer
                      </button>
                    )}

                    {isEditing && (
                      <div className="mt-3 space-y-2">
                        <textarea
                          rows={2}
                          value={draftValue}
                          onChange={(e) =>
                            setDraftAnswers((prev) => ({
                              ...prev,
                              [q.targetItemId]: e.target.value,
                            }))
                          }
                          placeholder="Type the confirmed answer (saved as a User clarification, not original source)..."
                          className="w-full rounded-lg border border-line-strong bg-paper px-3 py-2 text-xs leading-relaxed text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={!draftValue.trim()}
                            onClick={() => handleSave(q)}
                            className="rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
                          >
                            Save clarification
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingQuestionId(null)}
                            className="rounded-md border border-line-strong bg-paper px-3 py-1.5 text-xs font-medium text-ink-muted hover:bg-subtle"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 border-t border-line pt-4">
              <p className="text-[11px] leading-relaxed text-ink-soft">
                Answers update the brief{" "}
                <strong className="text-ink">locally &amp; instantly</strong> with
                separate provenance. Optional AI re-analysis checks for any new
                follow-up gaps.
              </p>
              {reanalyzeError && (
                <p className="mt-2 rounded-md border border-missing-border bg-missing-bg px-2.5 py-1.5 text-xs text-missing-ink">
                  {reanalyzeError}
                </p>
              )}
              <button
                type="button"
                onClick={onReanalyzeWithAI}
                disabled={
                  !canUseLiveAI || isReanalyzing || clarifications.length === 0
                }
                title={
                  !canUseLiveAI
                    ? "Requires OPENAI_API_KEY in .env.local"
                    : clarifications.length === 0
                    ? "Record at least one clarification first"
                    : "Re-analyze original request with clarifications as separate context"
                }
                className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-paper px-3 py-2 text-xs font-semibold text-ink hover:bg-subtle transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isReanalyzing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Re-analyzing with AI...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Optional: Re-analyze with AI
                  </>
                )}
              </button>
              {!canUseLiveAI && (
                <p className="mt-1.5 text-center text-[10.5px] text-ink-soft">
                  Add <code className="font-mono">OPENAI_API_KEY</code> to enable
                  optional AI re-analysis.
                </p>
              )}
            </div>
          </aside>
        ),
      },
    ],
    [
      activeFindingId,
      analysis,
      canUseLiveAI,
      clarifications.length,
      confirmedLines,
      draftAnswers,
      editedOverview,
      editingQuestionId,
      isReanalyzing,
      onChangeOverview,
      onReanalyzeWithAI,
      onRemoveClarification,
      onSelectFinding,
      openQuestionsCount,
      questions,
      reanalyzeError,
      showEvidenceDrawer,
      unresolvedLines,
      userLines,
    ]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-accent">
            Step 3 · Editable project brief
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-medium tracking-[-0.015em] text-ink sm:text-[36px]">
            Generated project brief
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Original client statements, user clarifications, and unresolved items
            stay separated to preserve the audit trail.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToAnalysis}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-paper px-3 py-2 text-xs font-semibold text-ink hover:bg-subtle transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Analysis
          </button>

          <button
            type="button"
            onClick={() =>
              copyText(
                formatQuestionsForClient(analysis, clarifications),
                "questions"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-paper px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle transition-colors"
          >
            {copiedType === "questions" ? (
              <>
                <Check className="h-3.5 w-3.5 text-confirmed-ink" aria-hidden="true" />
                Copied questions
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy questions ({openQuestionsCount})
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              copyText(
                formatBriefAsMarkdown({
                  analysis,
                  editedOverview,
                  clarifications,
                }),
                "brief"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover transition-colors"
          >
            {copiedType === "brief" ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied brief
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy brief (Markdown)
              </>
            )}
          </button>
        </div>
      </div>

      <MagicBento
        items={bentoItems}
        columns={3}
        autoRows="auto"
        gap={14}
        radius={20}
        theme="light"
        glowColor="#1d4e89"
        enableBorderGlow
        enableSpotlight
        spotlightRadius={320}
        clickEffect
        textAutoHide={false}
        intro
      />
    </div>
  );
}
