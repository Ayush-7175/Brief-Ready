import { z } from "zod";

export const ProvenanceSchema = z.enum([
  "original_confirmed",
  "original_unclear",
  "user_clarification",
  "unresolved",
]);

export type Provenance = z.infer<typeof ProvenanceSchema>;

export const PROVENANCE_META: Record<
  Provenance,
  { label: string; shortLabel: string; description: string }
> = {
  original_confirmed: {
    label: "Original-source confirmed",
    shortLabel: "Client stated",
    description:
      "Explicitly stated in the client's original request and verified by an exact quote.",
  },
  original_unclear: {
    label: "Original-source unclear",
    shortLabel: "Needs detail",
    description:
      "Mentioned in the original request, but vague or unmeasurable without clarification.",
  },
  user_clarification: {
    label: "User clarification",
    shortLabel: "User confirmed",
    description:
      "Added by you after reviewing the request. Not stated in the client's original message.",
  },
  unresolved: {
    label: "Still unresolved",
    shortLabel: "To be confirmed",
    description:
      "Not settled in the original request and not yet answered.",
  },
};

export const RiskLevelSchema = z.enum(["high", "medium", "low"]);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const RISK_ORDER: Record<RiskLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export const CategorySchema = z.enum([
  "deliverable",
  "feature",
  "constraint",
  "timeline",
  "design",
  "responsibility",
  "scope",
  "other",
]);
export type FindingCategory = z.infer<typeof CategorySchema>;

export const EvidenceSpanSchema = z.object({
  start: z.number().int().min(0),
  end: z.number().int().min(0),
  exactText: z.string().min(1),
});
export type EvidenceSpan = z.infer<typeof EvidenceSpanSchema>;

export const EvidenceStatusSchema = z.enum([
  "verified",
  "unverified",
  "not_applicable",
]);
export type EvidenceStatus = z.infer<typeof EvidenceStatusSchema>;

/**
 * Raw structured output proposed by an AI provider before deterministic validation.
 */
export const RawConfirmedProposalSchema = z.object({
  id: z.string().min(1).optional(),
  item: z.string().min(1),
  detail: z.string().optional().default(""),
  category: CategorySchema.optional().default("feature"),
  evidence: z.string().min(1),
});

export const RawUnclearProposalSchema = z.object({
  id: z.string().min(1).optional(),
  item: z.string().min(1),
  evidence: z.string().min(1),
  reason: z.string().min(1),
  risk: RiskLevelSchema.optional().default("medium"),
  riskRationale: z.string().min(1).optional().default("May affect scope or expectations."),
  question: z.string().min(1),
});

export const RawMissingProposalSchema = z.object({
  id: z.string().min(1).optional(),
  item: z.string().min(1),
  reason: z.string().min(1),
  risk: RiskLevelSchema.optional().default("medium"),
  riskRationale: z.string().min(1).optional().default("Unanswered decision before build starts."),
  question: z.string().min(1),
});

export const RawAnalysisProposalSchema = z.object({
  projectOverview: z.string().min(1),
  confirmed: z.array(RawConfirmedProposalSchema).default([]),
  unclear: z.array(RawUnclearProposalSchema).default([]),
  missing: z.array(RawMissingProposalSchema).default([]),
});

export type RawAnalysisProposal = z.infer<typeof RawAnalysisProposalSchema>;

/**
 * Validated, provenance-safe records used across the UI and brief exporter.
 */
export const ValidatedConfirmedItemSchema = z.object({
  id: z.string().min(1),
  item: z.string().min(1),
  detail: z.string(),
  category: CategorySchema,
  provenance: z.literal("original_confirmed"),
  evidenceStatus: z.literal("verified"),
  evidence: z.string().min(1),
  evidenceSpan: EvidenceSpanSchema,
  matchMode: z.enum(["exact", "whitespace_normalized", "case_insensitive"]),
});
export type ValidatedConfirmedItem = z.infer<typeof ValidatedConfirmedItemSchema>;

export const ValidatedUnclearItemSchema = z.object({
  id: z.string().min(1),
  item: z.string().min(1),
  provenance: z.literal("original_unclear"),
  evidenceStatus: z.literal("verified"),
  evidence: z.string().min(1),
  evidenceSpan: EvidenceSpanSchema,
  matchMode: z.enum(["exact", "whitespace_normalized", "case_insensitive"]),
  reason: z.string().min(1),
  risk: RiskLevelSchema,
  riskRationale: z.string().min(1),
  question: z.string().min(1),
});
export type ValidatedUnclearItem = z.infer<typeof ValidatedUnclearItemSchema>;

export const ValidatedMissingItemSchema = z.object({
  id: z.string().min(1),
  item: z.string().min(1),
  provenance: z.literal("unresolved"),
  evidenceStatus: z.literal("not_applicable"),
  reason: z.string().min(1),
  risk: RiskLevelSchema,
  riskRationale: z.string().min(1),
  question: z.string().min(1),
});
export type ValidatedMissingItem = z.infer<typeof ValidatedMissingItemSchema>;

export const UnverifiedFindingSchema = z.object({
  id: z.string().min(1),
  proposedType: z.enum(["confirmed", "unclear"]),
  item: z.string().min(1),
  proposedEvidence: z.string(),
  reason: z.string().min(1),
  rejectionReason: z.string().min(1),
});
export type UnverifiedFinding = z.infer<typeof UnverifiedFindingSchema>;

export const UserClarificationSchema = z.object({
  targetItemId: z.string().min(1),
  targetKind: z.enum(["unclear", "missing"]),
  item: z.string().min(1),
  question: z.string().min(1),
  answer: z.string().min(1),
  answeredAt: z.string().min(1),
  provenance: z.literal("user_clarification"),
});
export type UserClarification = z.infer<typeof UserClarificationSchema>;

export const ValidationStatsSchema = z.object({
  totalProposedConfirmed: z.number().int().min(0),
  verifiedConfirmed: z.number().int().min(0),
  totalProposedUnclear: z.number().int().min(0),
  verifiedUnclear: z.number().int().min(0),
  rejectedUnverifiedCount: z.number().int().min(0),
  totalMissing: z.number().int().min(0),
});
export type ValidationStats = z.infer<typeof ValidationStatsSchema>;

export const ProviderMetaSchema = z.object({
  name: z.string().min(1),
  model: z.string().min(1),
  analyzedAt: z.string().min(1),
  mode: z.enum(["live", "sample"]),
});
export type ProviderMeta = z.infer<typeof ProviderMetaSchema>;

export const AnalysisResultSchema = z.object({
  originalRequest: z.string().min(1),
  provider: ProviderMetaSchema,
  projectOverview: z.string().min(1),
  confirmed: z.array(ValidatedConfirmedItemSchema),
  unclear: z.array(ValidatedUnclearItemSchema),
  missing: z.array(ValidatedMissingItemSchema),
  unverifiedFindings: z.array(UnverifiedFindingSchema),
  validationStats: ValidationStatsSchema,
});
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;

/**
 * API request / response contracts
 */
export const AnalyzeRequestSchema = z.object({
  requestText: z
    .string()
    .transform((v) => v) // Preserve exact characters; do NOT normalize original wording
    .refine((v) => v.trim().length >= 10, {
      message: "Please paste a client request of at least 10 characters.",
    })
    .refine((v) => v.length <= 12000, {
      message: "Request is too long (maximum 12,000 characters).",
    }),
  clarifications: z
    .array(
      z.object({
        targetItemId: z.string().min(1),
        targetKind: z.enum(["unclear", "missing"]),
        item: z.string().min(1),
        question: z.string().min(1),
        answer: z.string().min(1),
      })
    )
    .optional()
    .default([]),
});
export type AnalyzeRequestPayload = z.infer<typeof AnalyzeRequestSchema>;

export const AnalyzeResponseSchema = z.object({
  analysis: AnalysisResultSchema,
});
export type AnalyzeResponsePayload = z.infer<typeof AnalyzeResponseSchema>;

/**
 * Client-side editable brief state (tracks edits & separate user clarifications).
 */
export interface QuestionEntry {
  targetItemId: string;
  targetKind: "unclear" | "missing";
  item: string;
  question: string;
  reason: string;
  risk: RiskLevel;
  riskRationale: string;
  originalEvidence?: string;
  status: "open" | "answered";
  clarification?: UserClarification;
}

export interface DeliverableLine {
  id: string;
  label: string;
  provenance: Provenance;
  evidenceQuote?: string;
  clarificationAnswer?: string;
  checked: boolean;
}
