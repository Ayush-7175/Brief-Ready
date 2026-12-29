import {
  RISK_ORDER,
  type AnalysisResult,
  type DeliverableLine,
  type QuestionEntry,
  type UserClarification,
} from "./schema";

/**
 * Deterministically derives prioritized clarification questions from verified
 * unclear items and missing decisions, attaching user clarifications without
 * modifying or overwriting original source findings.
 */
export function buildPrioritizedQuestions(
  analysis: AnalysisResult,
  clarifications: UserClarification[]
): QuestionEntry[] {
  const byTarget = new Map<string, UserClarification>();
  for (const c of clarifications) {
    byTarget.set(c.targetItemId, c);
  }

  const entries: QuestionEntry[] = [];

  for (const u of analysis.unclear) {
    const clarification = byTarget.get(u.id);
    entries.push({
      targetItemId: u.id,
      targetKind: "unclear",
      item: u.item,
      question: u.question,
      reason: u.reason,
      risk: u.risk,
      riskRationale: u.riskRationale,
      originalEvidence: u.evidence,
      status: clarification ? "answered" : "open",
      clarification,
    });
  }

  for (const m of analysis.missing) {
    const clarification = byTarget.get(m.id);
    entries.push({
      targetItemId: m.id,
      targetKind: "missing",
      item: m.item,
      question: m.question,
      reason: m.reason,
      risk: m.risk,
      riskRationale: m.riskRationale,
      status: clarification ? "answered" : "open",
      clarification,
    });
  }

  return entries.sort((a, b) => {
    // Open questions stay ahead of answered ones; within each group sort by risk.
    if (a.status !== b.status) {
      return a.status === "open" ? -1 : 1;
    }
    const riskDiff = RISK_ORDER[a.risk] - RISK_ORDER[b.risk];
    if (riskDiff !== 0) return riskDiff;
    // Slightly prioritize unclear wording over totally absent decisions at equal risk
    if (a.targetKind !== b.targetKind) {
      return a.targetKind === "unclear" ? -1 : 1;
    }
    return a.item.localeCompare(b.item);
  });
}

/**
 * Deterministically builds deliverables checklist lines while keeping provenance
 * strictly separated:
 * - Original-source confirmed (checked by default)
 * - User clarifications (kept separate from original client statements)
 * - Still unresolved (unchecked, marked "To be confirmed")
 */
export function buildDeliverablesChecklist(
  analysis: AnalysisResult,
  clarifications: UserClarification[]
): DeliverableLine[] {
  const byTarget = new Map<string, UserClarification>();
  for (const c of clarifications) {
    byTarget.set(c.targetItemId, c);
  }

  const lines: DeliverableLine[] = [];

  for (const item of analysis.confirmed) {
    lines.push({
      id: `del-conf-${item.id}`,
      label: item.item,
      provenance: "original_confirmed",
      evidenceQuote: item.evidence,
      checked: true,
    });
  }

  for (const u of analysis.unclear) {
    const clarification = byTarget.get(u.id);
    if (clarification) {
      lines.push({
        id: `del-clar-${u.id}`,
        label: u.item,
        provenance: "user_clarification",
        evidenceQuote: u.evidence,
        clarificationAnswer: clarification.answer,
        checked: true,
      });
    } else {
      lines.push({
        id: `del-unres-${u.id}`,
        label: `${u.item} — To be confirmed`,
        provenance: "original_unclear",
        evidenceQuote: u.evidence,
        checked: false,
      });
    }
  }

  for (const m of analysis.missing) {
    const clarification = byTarget.get(m.id);
    if (clarification) {
      lines.push({
        id: `del-clar-${m.id}`,
        label: m.item,
        provenance: "user_clarification",
        clarificationAnswer: clarification.answer,
        checked: true,
      });
    } else {
      lines.push({
        id: `del-unres-${m.id}`,
        label: `${m.item} — To be confirmed`,
        provenance: "unresolved",
        checked: false,
      });
    }
  }

  return lines;
}

/**
 * Formats the editable brief into clean Markdown for pasting into Notion,
 * Google Docs, Linear, or email, preserving exact provenance labels.
 */
export function formatBriefAsMarkdown(params: {
  analysis: AnalysisResult;
  editedOverview: string;
  clarifications: UserClarification[];
}): string {
  const { analysis, editedOverview, clarifications } = params;
  const questions = buildPrioritizedQuestions(analysis, clarifications);
  const openQuestions = questions.filter((q) => q.status === "open");
  const clarificationById = new Map(clarifications.map((c) => [c.targetItemId, c]));

  const lines: string[] = [
    "# Project Brief",
    "",
    "## Project Overview",
    editedOverview.trim() || analysis.projectOverview,
    "",
    "## Deliverables & Scope Status",
    "",
    "### Original-source confirmed",
  ];

  if (analysis.confirmed.length === 0) {
    lines.push("- None explicitly confirmed in the original request.");
  } else {
    for (const item of analysis.confirmed) {
      lines.push(`- [x] **${item.item}** — Evidence: "${item.evidence}"`);
    }
  }

  lines.push("", "### User clarifications (added after review, not in original request)");
  if (clarifications.length === 0) {
    lines.push("- None recorded yet.");
  } else {
    for (const c of clarifications) {
      lines.push(`- [x] **${c.item}:** ${c.answer} *(User clarification)*`);
    }
  }

  const stillUnclear = analysis.unclear.filter((u) => !clarificationById.has(u.id));
  const stillMissing = analysis.missing.filter((m) => !clarificationById.has(m.id));

  lines.push("", "### Still unresolved — To be confirmed");
  if (stillUnclear.length === 0 && stillMissing.length === 0) {
    lines.push("- All identified open items have a user clarification recorded.");
  } else {
    for (const u of stillUnclear) {
      lines.push(
        `- [ ] **${u.item}** — To be confirmed *(Original-source unclear: "${u.evidence}" — ${u.reason})*`
      );
    }
    for (const m of stillMissing) {
      lines.push(`- [ ] **${m.item}** — To be confirmed *(Missing decision: ${m.reason})*`);
    }
  }

  lines.push("", "## Open Questions for Client (Prioritized by Risk)");
  if (openQuestions.length === 0) {
    lines.push("- No open questions remaining.");
  } else {
    openQuestions.forEach((q, idx) => {
      lines.push(
        `${idx + 1}. **[${q.risk.toUpperCase()} RISK]** ${q.question} *(Why it matters: ${q.riskRationale})*`
      );
    });
  }

  lines.push(
    "",
    "## Original Client Request (Unchanged Source)",
    ...analysis.originalRequest.split("\n").map((line) => `> ${line}`),
    "",
    `---`,
    `*Generated with BriefReady (${analysis.provider.mode === "sample" ? "Sample offline preview" : `${analysis.provider.name} / ${analysis.provider.model}`}). Quotes verified deterministically against the original request.*`
  );

  return lines.join("\n");
}

/**
 * Formats only the remaining open client questions so a freelancer can paste
 * them straight into an email, Slack, or WhatsApp reply.
 */
export function formatQuestionsForClient(
  analysis: AnalysisResult,
  clarifications: UserClarification[]
): string {
  const openQuestions = buildPrioritizedQuestions(analysis, clarifications).filter(
    (q) => q.status === "open"
  );

  if (openQuestions.length === 0) {
    return "All identified questions have been addressed.";
  }

  const lines: string[] = [
    "Thanks for sending this over. Before I confirm scope, timeline, and estimate, could you clarify a few details?",
    "",
  ];

  openQuestions.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q.question}`);
  });

  lines.push("", "Once you confirm these, I'll finalize the project brief.");
  return lines.join("\n");
}

/**
 * Safely merges clarification records when an optional AI re-analysis runs,
 * retaining existing user clarifications that match either the same target ID
 * or the same item title (case-insensitive) — never converting them into
 * original client statements.
 */
export function reconcileClarificationsAfterReanalysis(
  existing: UserClarification[],
  nextAnalysis: AnalysisResult
): UserClarification[] {
  if (existing.length === 0) return [];

  const nextTargets = new Map<string, { id: string; kind: "unclear" | "missing"; item: string }>();
  for (const u of nextAnalysis.unclear) {
    nextTargets.set(u.id, { id: u.id, kind: "unclear", item: u.item });
    nextTargets.set(`label:${u.item.trim().toLowerCase()}`, {
      id: u.id,
      kind: "unclear",
      item: u.item,
    });
  }
  for (const m of nextAnalysis.missing) {
    nextTargets.set(m.id, { id: m.id, kind: "missing", item: m.item });
    nextTargets.set(`label:${m.item.trim().toLowerCase()}`, {
      id: m.id,
      kind: "missing",
      item: m.item,
    });
  }

  const matchedTargets = new Set<string>();
  return existing.map((clarification) => {
    const byId = nextTargets.get(clarification.targetItemId);
    const byLabel = nextTargets.get(`label:${clarification.item.trim().toLowerCase()}`);
    const match = byId ?? byLabel;
    if (match && !matchedTargets.has(match.id)) {
      matchedTargets.add(match.id);
      return {
        ...clarification,
        targetItemId: match.id,
        targetKind: match.kind,
        provenance: "user_clarification" as const,
      };
    }
    // Preserve orphaned clarifications so user history is never silently dropped.
    return {
      ...clarification,
      provenance: "user_clarification" as const,
    };
  });
}
