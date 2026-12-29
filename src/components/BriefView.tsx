"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Copy,
  FileDown,
  FileText,
  Loader2,
  MessageSquarePlus,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
} from "lucide-react";
import {
  buildDeliverablesChecklist,
  buildPrioritizedQuestions,
  formatBriefAsMarkdown,
  formatQuestionsForClient,
} from "@/lib/brief";
import {
  buildClientReadyBriefContent,
  downloadDocxBrief,
  downloadMarkdownBrief,
  formatClientReadyBriefMarkdown,
  formatEditTimestampLocal,
  printBriefPdf,
  type BriefExportInput,
} from "@/lib/export";
import type {
  AnalysisResult,
  QuestionEntry,
  UserClarification,
} from "@/lib/schema";
import { EvidenceRail } from "./EvidenceRail";
import MagicBento, { type MagicBentoItem } from "./MagicBento";
import { ProvenanceBadge, RiskBadge } from "./ProvenanceBadge";

interface BriefViewProps {
  analysis: AnalysisResult;
  editedOverview: string;
  onChangeOverview: (val: string) => void;
  clarifications: UserClarification[];
  lastEditedAt: string | null;
  onSaveClarification: (entry: QuestionEntry, answer: string) => void;
  onRemoveClarification: (targetItemId: string) => void;
  onReanalyzeWithAI: () => void;
  isReanalyzing: boolean;
  reanalyzeError: string | null;
  canUseLiveAI: boolean;
  providerEnvHint: string;
  activeFindingId: string | null;
  onSelectFinding: (id: string | null) => void;
  onBackToAnalysis: () => void;
}

type ViewMode = "draft" | "client";

const PRINT_STYLES = `
.brief-print-area { display: none; }
@media print {
  @page { margin: 16mm; }
  html, body { background: #ffffff !important; }
  body * { visibility: hidden !important; }
  .brief-print-area, .brief-print-area * { visibility: visible !important; }
  .brief-print-area {
    display: block !important;
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    padding: 0;
    color: #111827;
    font-family: Georgia, "Times New Roman", serif;
    font-size: 11.5pt;
    line-height: 1.5;
  }
  .brief-print-area h1 { font-size: 22pt; margin: 0 0 4pt; }
  .brief-print-area .brief-print-meta {
    color: #4b5563;
    font-size: 9.5pt;
    margin: 0 0 18pt;
  }
  .brief-print-area h2 {
    font-size: 13pt;
    margin: 18pt 0 6pt;
    padding-bottom: 3pt;
    border-bottom: 1px solid #cbd5e1;
    page-break-after: avoid;
  }
  .brief-print-area p { margin: 0 0 8pt; }
  .brief-print-area ul, .brief-print-area ol { margin: 0 0 8pt 18pt; padding: 0; }
  .brief-print-area li { margin: 0 0 4pt; page-break-inside: avoid; }
}
`;

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    document.body.removeChild(area);
  }
}

/** Hidden on screen; becomes the sole printable content on `window.print()`. */
function PrintBriefDocument(input: BriefExportInput) {
  const content = buildClientReadyBriefContent(input);

  return (
    <article className="brief-print-area" aria-hidden="true">
      <h1>{content.title}</h1>
      {content.lastEditedText && (
        <p className="brief-print-meta">Last edited: {content.lastEditedText}</p>
      )}

      <h2>Project Overview</h2>
      <p>{content.overview}</p>

      <h2>Confirmed Requirements</h2>
      {content.confirmed.length === 0 ? (
        <p>None confirmed yet.</p>
      ) : (
        <ul>
          {content.confirmed.map(({ label, checked }) => (
            <li key={label}>
              {checked ? "\u2713" : "\u25CB"} {label}
            </li>
          ))}
        </ul>
      )}

      <h2>Your Confirmed Details</h2>
      {content.clarified.length === 0 ? (
        <p>None recorded yet.</p>
      ) : (
        <ul>
          {content.clarified.map(({ item, answer, checked }) => (
            <li key={item}>
              {checked ? "\u2713" : "\u25CB"} <strong>{item}:</strong> {answer}
            </li>
          ))}
        </ul>
      )}

      <h2>Still To Be Confirmed</h2>
      {content.openItems.length === 0 ? (
        <p>Nothing outstanding.</p>
      ) : (
        <ul>
          {content.openItems.map(({ label, checked }) => (
            <li key={label}>
              {checked ? "\u2713" : "\u25CB"} {label}
            </li>
          ))}
        </ul>
      )}

      <h2>Open Questions</h2>
      {content.openQuestions.length === 0 ? (
        <p>No open questions remaining.</p>
      ) : (
        <ol>
          {content.openQuestions.map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ol>
      )}
    </article>
  );
}

export function BriefView({
  analysis,
  editedOverview,
  onChangeOverview,
  clarifications,
  lastEditedAt,
  onSaveClarification,
  onRemoveClarification,
  onReanalyzeWithAI,
  isReanalyzing,
  reanalyzeError,
  canUseLiveAI,
  providerEnvHint,
  activeFindingId,
  onSelectFinding,
  onBackToAnalysis,
}: BriefViewProps) {
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<"brief" | "questions" | null>(null);
  const [copiedQuestionId, setCopiedQuestionId] = useState<string | null>(null);
  const [showEvidenceDrawer, setShowEvidenceDrawer] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("draft");
  const [checkedOverrides, setCheckedOverrides] = useState<Record<string, boolean>>({});

  const isClientView = viewMode === "client";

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
  const lastEditedLabel = formatEditTimestampLocal(lastEditedAt);
  const isChecked = (line: { id: string; checked: boolean }) =>
    checkedOverrides[line.id] ?? line.checked;
  const toggleChecked = (line: { id: string; checked: boolean }) =>
    setCheckedOverrides((prev) => ({
      ...prev,
      [line.id]: !(prev[line.id] ?? line.checked),
    }));
  const exportInput: BriefExportInput = {
    analysis,
    editedOverview,
    clarifications,
    lastEditedAt,
    checkedOverrides,
  };

  async function copyText(text: string, type: "brief" | "questions") {
    await writeClipboard(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2200);
  }

  async function copyQuestion(q: QuestionEntry) {
    await writeClipboard(q.question);
    setCopiedQuestionId(q.targetItemId);
    setTimeout(() => {
      setCopiedQuestionId((current) =>
        current === q.targetItemId ? null : current
      );
    }, 1800);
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
                {isClientView ? "Project brief" : "Project brief draft"}
              </h2>
              {!isClientView && (
                <div className="flex flex-wrap gap-1.5">
                  <ProvenanceBadge provenance="original_confirmed" compact />
                  <ProvenanceBadge provenance="user_clarification" compact />
                  <ProvenanceBadge provenance="unresolved" compact />
                </div>
              )}
            </div>

            {/* Editable Project Overview */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="brief-overview-editor"
                  className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted"
                >
                  {isClientView ? "Project overview" : "Project overview (editable)"}
                </label>
                {!isClientView &&
                  editedOverview !== analysis.projectOverview && (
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
                {isClientView ? "Scope & deliverables" : "Deliverables & scope status"}
              </h3>

              {/* Group 1: Original-source confirmed */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  {isClientView ? (
                    <h4 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-confirmed-ink">
                      Confirmed requirements
                    </h4>
                  ) : (
                    <ProvenanceBadge provenance="original_confirmed" />
                  )}
                  <span className="font-mono text-[11px] text-ink-soft">
                    {confirmedLines.length} item{confirmedLines.length === 1 ? "" : "s"}
                  </span>
                </div>
                {confirmedLines.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-line px-3.5 py-3 text-xs text-ink-soft">
                    {isClientView
                      ? "No requirements confirmed in the original request yet."
                      : "No deliverables explicitly confirmed in the original request."}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {confirmedLines.map((line) => {
                      const checked = isChecked(line);
                      return (
                        <li key={line.id}>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            title={checked ? "Mark as not done" : "Mark as done"}
                            onClick={() => toggleChecked(line)}
                            className={`flex w-full items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                              checked
                                ? "border-confirmed-border/75 bg-confirmed-bg/45 hover:bg-confirmed-bg/70"
                                : "border-line bg-paper/80 hover:border-confirmed-border/60"
                            }`}
                          >
                            {checked ? (
                              <CheckSquare
                                className="mt-0.5 h-4 w-4 shrink-0 text-confirmed-ink"
                                aria-hidden="true"
                              />
                            ) : (
                              <Square
                                className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft"
                                aria-hidden="true"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-sm font-medium ${
                                  checked ? "text-ink" : "text-ink-muted"
                                }`}
                              >
                                {line.label}
                              </p>
                              {!isClientView && line.evidenceQuote && (
                                <p className="mt-0.5 font-mono text-[11px] text-confirmed-ink">
                                  Quote: &ldquo;{line.evidenceQuote}&rdquo;
                                </p>
                              )}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Group 2: User clarifications (separate provenance!) */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  {isClientView ? (
                    <h4 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-user-ink">
                      Your confirmed details
                    </h4>
                  ) : (
                    <ProvenanceBadge provenance="user_clarification" />
                  )}
                  <span className="font-mono text-[11px] text-ink-soft">
                    {userLines.length} item{userLines.length === 1 ? "" : "s"}
                  </span>
                </div>
                {userLines.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-line px-3.5 py-3 text-xs text-ink-soft">
                    {isClientView
                      ? "No additional details have been confirmed yet."
                      : "Answer open questions on the right to add user clarifications here. They stay clearly marked as added by you — not from the original client email."}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {userLines.map((line) => {
                      const checked = isChecked(line);
                      return (
                        <li key={line.id}>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            title={checked ? "Mark as not done" : "Mark as done"}
                            onClick={() => toggleChecked(line)}
                            className={`flex w-full items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                              checked
                                ? "border-user-border/85 bg-user-bg/65 hover:bg-user-bg/85"
                                : "border-line bg-paper/80 hover:border-user-border/70"
                            }`}
                          >
                            {checked ? (
                              <CheckSquare
                                className="mt-0.5 h-4 w-4 shrink-0 text-user-ink"
                                aria-hidden="true"
                              />
                            ) : (
                              <Square
                                className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft"
                                aria-hidden="true"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-sm font-medium ${
                                  checked ? "text-ink" : "text-ink-muted"
                                }`}
                              >
                                {line.label}:{" "}
                                <span className="font-normal text-user-ink">
                                  {line.clarificationAnswer}
                                </span>
                              </p>
                              {!isClientView && (
                                <p className="mt-0.5 text-[11px] text-ink-muted">
                                  Confirmed by you after reviewing the request
                                  {line.evidenceQuote
                                    ? ` (original wording was "${line.evidenceQuote}")`
                                    : " (not mentioned in the original message)"}
                                  .
                                </p>
                              )}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Group 3: Still unresolved */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  {isClientView ? (
                    <h4 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-missing-ink">
                      Still to be confirmed
                    </h4>
                  ) : (
                    <ProvenanceBadge provenance="unresolved" />
                  )}
                  <span className="font-mono text-[11px] text-ink-soft">
                    {unresolvedLines.length} item{unresolvedLines.length === 1 ? "" : "s"}
                  </span>
                </div>
                {unresolvedLines.length === 0 ? (
                  <p className="rounded-lg border border-confirmed-border/60 bg-confirmed-bg/40 px-3.5 py-3 text-xs text-confirmed-ink">
                    {isClientView
                      ? "Everything is confirmed — nothing outstanding."
                      : "Every identified open question has a user clarification recorded."}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {unresolvedLines.map((line) => {
                      const isUnclear = line.provenance === "original_unclear";
                      const checked = isChecked(line);
                      const accentClass = isUnclear
                        ? "text-unclear-ink"
                        : "text-missing-ink";
                      return (
                        <li key={line.id}>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            title={checked ? "Mark as not done" : "Mark as done"}
                            onClick={() => toggleChecked(line)}
                            className={`flex w-full items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                              checked
                                ? "border-confirmed-border/75 bg-confirmed-bg/40 hover:bg-confirmed-bg/60"
                                : isUnclear
                                ? "border-unclear-border/70 bg-unclear-bg/40 hover:bg-unclear-bg/60"
                                : "border-missing-border/70 bg-missing-bg/35 hover:bg-missing-bg/55"
                            }`}
                          >
                            {checked ? (
                              <CheckSquare
                                className="mt-0.5 h-4 w-4 shrink-0 text-confirmed-ink"
                                aria-hidden="true"
                              />
                            ) : (
                              <Square
                                className={`mt-0.5 h-4 w-4 shrink-0 ${accentClass}`}
                                aria-hidden="true"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-sm ${
                                  checked
                                    ? "text-ink line-through decoration-line-strong"
                                    : "text-ink"
                                }`}
                              >
                                {line.label}
                              </p>
                              {!checked &&
                                (isClientView ? (
                                  <p className="mt-0.5 text-[11px] text-ink-soft">
                                    Awaiting confirmation before this can be included in scope.
                                  </p>
                                ) : (
                                  <p className="mt-0.5 text-[11px] text-ink-soft">
                                    {isUnclear && line.evidenceQuote
                                      ? `Original-source unclear ("${line.evidenceQuote}") — awaiting concrete definition.`
                                      : "Missing decision — do not assume this is in scope until confirmed."}
                                  </p>
                                ))}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            {/* Internal validation audit — hidden in Client-ready view */}
            {!isClientView && (
              <div className="mt-6 rounded-xl border border-line bg-canvas/55 p-3.5">
                <div className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  <ShieldCheck className="h-3.5 w-3.5 text-confirmed-ink" aria-hidden="true" />
                  Validation audit (internal)
                </div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-muted">
                  {analysis.validationStats.verifiedConfirmed} confirmed and{" "}
                  {analysis.validationStats.verifiedUnclear} unclear quote
                  {analysis.validationStats.verifiedUnclear === 1 ? "" : "s"} verified
                  verbatim against the original request.{" "}
                  {analysis.validationStats.rejectedUnverifiedCount} unverified AI
                  finding{analysis.validationStats.rejectedUnverifiedCount === 1 ? "" : "s"}{" "}
                  blocked.
                </p>
                {analysis.unverifiedFindings.length > 0 && (
                  <ul className="mt-2 space-y-1.5">
                    {analysis.unverifiedFindings.map((finding) => (
                      <li
                        key={finding.id}
                        className="rounded-lg border border-missing-border bg-missing-bg/60 px-2.5 py-1.5 text-[11px] text-missing-ink"
                      >
                        <span className="font-semibold">{finding.item}</span> —{" "}
                        {finding.rejectionReason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Collapsible unchanged original client request (internal audit view) */}
            {!isClientView && (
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
            )}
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
                  {isClientView ? "Open questions for the client" : "Ask the client"}
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {isClientView
                    ? "Questions to confirm before finalizing scope."
                    : "Prioritized by impact on scope, timeline, cost, or architecture."}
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
                      {!isClientView && (
                        <div className="flex items-center gap-1.5">
                          <RiskBadge risk={q.risk} />
                          {q.status === "answered" && (
                            <ProvenanceBadge provenance="user_clarification" compact />
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-2 flex items-start justify-between gap-2">
                      <p className="text-[13.5px] font-medium leading-snug text-ink">
                        {q.question}
                      </p>
                      <button
                        type="button"
                        onClick={() => copyQuestion(q)}
                        title={
                          copiedQuestionId === q.targetItemId
                            ? "Copied question"
                            : "Copy question"
                        }
                        aria-label={`Copy question: ${q.item}`}
                        className="shrink-0 rounded-md border border-line bg-paper p-1.5 text-ink-muted transition-colors hover:border-accent hover:text-accent"
                      >
                        {copiedQuestionId === q.targetItemId ? (
                          <Check className="h-3.5 w-3.5 text-confirmed-ink" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {!isClientView && (
                      <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft">
                        <span className="font-medium text-ink-muted">Why it matters:</span>{" "}
                        {q.riskRationale}
                      </p>
                    )}

                    {q.status === "answered" && !isEditing && q.clarification && (
                      <div className="mt-3 rounded-lg border border-user-border bg-paper px-3 py-2">
                        <p className="text-xs text-ink">
                          {isClientView ? (
                            <>
                              <span className="font-medium text-user-ink">Confirmed: </span>
                              {q.clarification.answer}
                            </>
                          ) : (
                            <>
                              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-user-ink">
                                Your answer:
                              </span>{" "}
                              {q.clarification.answer}
                            </>
                          )}
                        </p>
                        {!isClientView && (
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
                        )}
                      </div>
                    )}

                    {!isClientView && q.status === "open" && !isEditing && (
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

                    {!isClientView && isEditing && (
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

            {!isClientView && (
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
                      ? `Requires ${providerEnvHint} in .env.local`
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
                  <p className="mt-1.5 text-center text-[10.5px] leading-snug text-ink-soft">
                    Add <code className="font-mono">{providerEnvHint}</code> to .env.local
                    to enable optional AI re-analysis.
                  </p>
                )}
              </div>
            )}
          </aside>
        ),
      },
    ],
    [
      activeFindingId,
      analysis,
      canUseLiveAI,
      checkedOverrides,
      clarifications.length,
      confirmedLines,
      copiedQuestionId,
      draftAnswers,
      editedOverview,
      editingQuestionId,
      isClientView,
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
    <>
      <style>{PRINT_STYLES}</style>
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9">
      <div className="mb-6 border-b border-line pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-accent">
              {isClientView
                ? "Client-ready · Shareable brief"
                : "Step 3 · Editable project brief"}
            </p>
            <h1 className="mt-1 font-editorial text-3xl font-medium tracking-[-0.015em] text-ink sm:text-[36px]">
              {isClientView
                ? "Client-ready project brief"
                : "Generated project brief"}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-ink-muted">
              {isClientView
                ? "A clean summary of confirmed scope, recorded clarifications, and open questions. Internal risk labels, validator notes, and unverified findings are hidden."
                : "Original client statements, user clarifications, and unresolved items stay separated to preserve the audit trail."}
            </p>
            {lastEditedAt && lastEditedLabel && (
              <p className="mt-1.5 text-[11px] text-ink-soft">
                Last edited{" "}
                <time dateTime={lastEditedAt} suppressHydrationWarning>
                  {lastEditedLabel}
                </time>
              </p>
            )}
          </div>

          <div className="flex flex-col items-end gap-2.5">
            <div
              role="group"
              aria-label="Brief view mode"
              className="inline-flex rounded-lg border border-line bg-subtle/70 p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode("draft")}
                aria-pressed={!isClientView}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  !isClientView
                    ? "bg-paper text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Draft (internal)
              </button>
              <button
                type="button"
                onClick={() => setViewMode("client")}
                aria-pressed={isClientView}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  isClientView
                    ? "bg-paper text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Client-ready
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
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
                    isClientView
                      ? formatClientReadyBriefMarkdown(exportInput)
                      : formatBriefAsMarkdown({
                          analysis,
                          editedOverview,
                          clarifications,
                        }),
                    "brief"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-paper px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle transition-colors"
              >
                {copiedType === "brief" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-confirmed-ink" aria-hidden="true" />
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
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
              Export client-ready
            </span>
            <button
              type="button"
              onClick={() => downloadMarkdownBrief(exportInput)}
              title="Download client-ready brief as Markdown"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[11px] font-semibold text-ink hover:border-accent hover:bg-accent-soft/40 transition-colors"
            >
              <FileText className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Markdown
            </button>
            <button
              type="button"
              onClick={printBriefPdf}
              title="Print or save the client-ready brief as PDF"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[11px] font-semibold text-ink hover:border-accent hover:bg-accent-soft/40 transition-colors"
            >
              <Printer className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => downloadDocxBrief(exportInput)}
              title="Download client-ready brief as Word (.docx)"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[11px] font-semibold text-ink hover:border-accent hover:bg-accent-soft/40 transition-colors"
            >
              <FileDown className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              DOCX
            </button>
          </div>
          <p className="text-[11px] text-ink-soft">
            Exports always use the client-ready version (internal risk labels and
            audit notes excluded).
          </p>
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

      <PrintBriefDocument
        analysis={analysis}
        editedOverview={editedOverview}
        clarifications={clarifications}
        lastEditedAt={lastEditedAt}
      />
      </div>
    </>
  );
}
