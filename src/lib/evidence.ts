import type {
  AnalysisResult,
  EvidenceSpan,
  ProviderMeta,
  RawAnalysisProposal,
  UnverifiedFinding,
  ValidatedConfirmedItem,
  ValidatedMissingItem,
  ValidatedUnclearItem,
} from "./schema";

export type MatchMode = "exact" | "whitespace_normalized" | "case_insensitive";

export interface QuoteMatchResult {
  span: EvidenceSpan;
  matchMode: MatchMode;
}

/**
 * Strips common accidental surrounding quotes the model might add around a quote.
 * Does NOT modify the original client request string.
 */
function stripOuterQuotes(value: string): string {
  const trimmed = value.trim();
  const pairs: Array<[string, string]> = [
    ['"', '"'],
    ["'", "'"],
    ["“", "”"],
    ["‘", "’"],
  ];
  for (const [open, close] of pairs) {
    if (
      trimmed.length >= 2 &&
      trimmed.startsWith(open) &&
      trimmed.endsWith(close)
    ) {
      return trimmed.slice(open.length, trimmed.length - close.length).trim();
    }
  }
  return trimmed;
}

/**
 * Builds a regex matching the candidate quote while tolerating minor whitespace
 * differences (e.g., line break vs space) and returning exact indices in `source`.
 */
function findWhitespaceNormalizedMatch(
  source: string,
  candidate: string,
  caseInsensitive: boolean
): { start: number; end: number } | null {
  const tokens = candidate.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;

  const escaped = tokens.map((token) =>
    token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  );
  const pattern = escaped.join("\\s+");
  const flags = caseInsensitive ? "i" : "";
  const regex = new RegExp(pattern, flags);
  const match = regex.exec(source);

  if (!match || match.index < 0) return null;
  return {
    start: match.index,
    end: match.index + match[0].length,
  };
}

/**
 * Deterministically validates that a proposed quote actually exists inside the
 * untouched `originalRequest` string and returns the exact slice & span.
 *
 * Returns `null` if the quote cannot be verified against the original wording.
 */
export function verifyEvidenceQuote(
  originalRequest: string,
  proposedQuote: string
): QuoteMatchResult | null {
  if (!originalRequest || !proposedQuote) return null;

  const cleaned = stripOuterQuotes(proposedQuote);
  if (cleaned.length < 2) return null;

  // Reject ellipses that indicate the model stitched separate sentences together.
  if (cleaned.includes("...") || cleaned.includes("…")) {
    return null;
  }

  // 1. Exact substring match
  const exactIndex = originalRequest.indexOf(cleaned);
  if (exactIndex !== -1) {
    const end = exactIndex + cleaned.length;
    return {
      span: {
        start: exactIndex,
        end,
        exactText: originalRequest.slice(exactIndex, end),
      },
      matchMode: "exact",
    };
  }

  // 2. Exact words with normalized whitespace (still maps to exact original slice)
  const wsMatch = findWhitespaceNormalizedMatch(originalRequest, cleaned, false);
  if (wsMatch) {
    return {
      span: {
        start: wsMatch.start,
        end: wsMatch.end,
        exactText: originalRequest.slice(wsMatch.start, wsMatch.end),
      },
      matchMode: "whitespace_normalized",
    };
  }

  // 3. Case-insensitive exact wording match (returns original casing from source)
  const ciMatch = findWhitespaceNormalizedMatch(originalRequest, cleaned, true);
  if (ciMatch) {
    return {
      span: {
        start: ciMatch.start,
        end: ciMatch.end,
        exactText: originalRequest.slice(ciMatch.start, ciMatch.end),
      },
      matchMode: "case_insensitive",
    };
  }

  return null;
}

function makeStableId(prefix: string, rawId: string | undefined, index: number): string {
  const sanitized = rawId
    ?.toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (sanitized && sanitized.length > 0) {
    return sanitized;
  }
  return `${prefix}-${index + 1}`;
}

function uniqueId(base: string, seen: Set<string>): string {
  let candidate = base;
  let counter = 2;
  while (seen.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  seen.add(candidate);
  return candidate;
}

function normalizeDedupeKey(item: string, evidence: string): string {
  return `${item.trim().toLowerCase()}::${evidence.trim().toLowerCase()}`;
}

/**
 * Independently validates every AI-proposed finding against the untouched
 * original request. Any quote that does not literally exist in `originalRequest`
 * is rejected from verified findings and surfaced in `unverifiedFindings`.
 */
export function validateAnalysisProposal(
  originalRequest: string,
  proposal: RawAnalysisProposal,
  provider: ProviderMeta
): AnalysisResult {
  const usedIds = new Set<string>();
  const confirmed: ValidatedConfirmedItem[] = [];
  const unclear: ValidatedUnclearItem[] = [];
  const missing: ValidatedMissingItem[] = [];
  const unverifiedFindings: UnverifiedFinding[] = [];
  const seenConfirmed = new Set<string>();
  const seenUnclear = new Set<string>();
  const seenMissing = new Set<string>();

  proposal.confirmed.forEach((raw, idx) => {
    const id = uniqueId(makeStableId("conf", raw.id, idx), usedIds);
    const match = verifyEvidenceQuote(originalRequest, raw.evidence);

    if (!match) {
      unverifiedFindings.push({
        id,
        proposedType: "confirmed",
        item: raw.item.trim(),
        proposedEvidence: raw.evidence.trim(),
        reason: raw.detail?.trim() || "Proposed as explicitly requested.",
        rejectionReason: raw.evidence.includes("...") || raw.evidence.includes("…")
          ? "Quote used an ellipsis instead of a single contiguous phrase from the original message."
          : "Quoted phrase does not appear in the original client request.",
      });
      return;
    }

    const dedupeKey = normalizeDedupeKey(raw.item, match.span.exactText);
    if (seenConfirmed.has(dedupeKey)) return;
    seenConfirmed.add(dedupeKey);

    confirmed.push({
      id,
      item: raw.item.trim(),
      detail: raw.detail?.trim() || "",
      category: raw.category,
      provenance: "original_confirmed",
      evidenceStatus: "verified",
      evidence: match.span.exactText,
      evidenceSpan: match.span,
      matchMode: match.matchMode,
    });
  });

  proposal.unclear.forEach((raw, idx) => {
    const id = uniqueId(makeStableId("unc", raw.id, idx), usedIds);
    const match = verifyEvidenceQuote(originalRequest, raw.evidence);

    if (!match) {
      unverifiedFindings.push({
        id,
        proposedType: "unclear",
        item: raw.item.trim(),
        proposedEvidence: raw.evidence.trim(),
        reason: raw.reason.trim(),
        rejectionReason: raw.evidence.includes("...") || raw.evidence.includes("…")
          ? "Quote used an ellipsis instead of a single contiguous phrase from the original message."
          : "Quoted phrase does not appear in the original client request.",
      });
      return;
    }

    const dedupeKey = normalizeDedupeKey(raw.item, match.span.exactText);
    if (seenUnclear.has(dedupeKey)) return;
    seenUnclear.add(dedupeKey);

    unclear.push({
      id,
      item: raw.item.trim(),
      provenance: "original_unclear",
      evidenceStatus: "verified",
      evidence: match.span.exactText,
      evidenceSpan: match.span,
      matchMode: match.matchMode,
      reason: raw.reason.trim(),
      risk: raw.risk,
      riskRationale: raw.riskRationale.trim(),
      question: raw.question.trim(),
    });
  });

  proposal.missing.forEach((raw, idx) => {
    const key = raw.item.trim().toLowerCase();
    if (seenMissing.has(key)) return;
    seenMissing.add(key);

    const id = uniqueId(makeStableId("miss", raw.id, idx), usedIds);
    missing.push({
      id,
      item: raw.item.trim(),
      provenance: "unresolved",
      evidenceStatus: "not_applicable",
      reason: raw.reason.trim(),
      risk: raw.risk,
      riskRationale: raw.riskRationale.trim(),
      question: raw.question.trim(),
    });
  });

  return {
    originalRequest,
    provider,
    projectOverview: proposal.projectOverview.trim(),
    confirmed,
    unclear,
    missing,
    unverifiedFindings,
    validationStats: {
      totalProposedConfirmed: proposal.confirmed.length,
      verifiedConfirmed: confirmed.length,
      totalProposedUnclear: proposal.unclear.length,
      verifiedUnclear: unclear.length,
      rejectedUnverifiedCount: unverifiedFindings.length,
      totalMissing: missing.length,
    },
  };
}

export interface HighlightSegment {
  text: string;
  start: number;
  end: number;
  findingIds: string[];
  confirmedIds: string[];
  unclearIds: string[];
}

/**
 * Splits `originalRequest` into contiguous non-overlapping text segments with
 * attached verified finding IDs so the Evidence Rail can highlight exact spans
 * without ever altering the client's original text.
 */
export function buildHighlightSegments(
  originalRequest: string,
  confirmed: ValidatedConfirmedItem[],
  unclear: ValidatedUnclearItem[]
): HighlightSegment[] {
  const len = originalRequest.length;
  if (len === 0) return [];

  const boundaries = new Set<number>([0, len]);
  const allSpans: Array<{
    id: string;
    kind: "confirmed" | "unclear";
    start: number;
    end: number;
  }> = [];

  for (const item of confirmed) {
    if (item.evidenceSpan.start >= 0 && item.evidenceSpan.end <= len && item.evidenceSpan.start < item.evidenceSpan.end) {
      boundaries.add(item.evidenceSpan.start);
      boundaries.add(item.evidenceSpan.end);
      allSpans.push({
        id: item.id,
        kind: "confirmed",
        start: item.evidenceSpan.start,
        end: item.evidenceSpan.end,
      });
    }
  }

  for (const item of unclear) {
    if (item.evidenceSpan.start >= 0 && item.evidenceSpan.end <= len && item.evidenceSpan.start < item.evidenceSpan.end) {
      boundaries.add(item.evidenceSpan.start);
      boundaries.add(item.evidenceSpan.end);
      allSpans.push({
        id: item.id,
        kind: "unclear",
        start: item.evidenceSpan.start,
        end: item.evidenceSpan.end,
      });
    }
  }

  const sortedPoints = Array.from(boundaries).sort((a, b) => a - b);
  const segments: HighlightSegment[] = [];

  for (let i = 0; i < sortedPoints.length - 1; i += 1) {
    const start = sortedPoints[i];
    const end = sortedPoints[i + 1];
    if (start >= end) continue;

    const confirmedIds: string[] = [];
    const unclearIds: string[] = [];

    for (const span of allSpans) {
      if (span.start <= start && span.end >= end) {
        if (span.kind === "confirmed") {
          confirmedIds.push(span.id);
        } else {
          unclearIds.push(span.id);
        }
      }
    }

    segments.push({
      text: originalRequest.slice(start, end),
      start,
      end,
      findingIds: [...confirmedIds, ...unclearIds],
      confirmedIds,
      unclearIds,
    });
  }

  return segments;
}
