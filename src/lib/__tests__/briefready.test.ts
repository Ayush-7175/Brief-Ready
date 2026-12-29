import { describe, expect, it } from "vitest";
import {
  buildDeliverablesChecklist,
  buildPrioritizedQuestions,
  formatBriefAsMarkdown,
  formatQuestionsForClient,
  reconcileClarificationsAfterReanalysis,
} from "../brief";
import {
  buildHighlightSegments,
  validateAnalysisProposal,
  verifyEvidenceQuote,
} from "../evidence";
import { buildSampleAnalysis, SAMPLE_REQUESTS } from "../samples";
import { buildUserPrompt } from "../ai/prompt";
import type { RawAnalysisProposal, UserClarification } from "../schema";

const ECOM_REQUEST =
  "Build me a modern e-commerce website quickly with payment functionality.\nIt should look professional and have everything a customer needs.";

const META = {
  name: "Test",
  model: "unit-fixture",
  analyzedAt: "2026-12-27T00:00:00.000Z",
  mode: "live" as const,
};

describe("verifyEvidenceQuote", () => {
  it("matches exact contiguous quotes and returns true character spans", () => {
    const res = verifyEvidenceQuote(ECOM_REQUEST, "payment functionality");
    expect(res).not.toBeNull();
    expect(res?.matchMode).toBe("exact");
    expect(res?.span.exactText).toBe("payment functionality");
    expect(ECOM_REQUEST.slice(res!.span.start, res!.span.end)).toBe(
      "payment functionality"
    );
  });

  it("strips accidental wrapping quotes without altering source text", () => {
    const res = verifyEvidenceQuote(ECOM_REQUEST, '“modern e-commerce website”');
    expect(res).not.toBeNull();
    expect(res?.span.exactText).toBe("modern e-commerce website");
  });

  it("supports line-break whitespace normalization while returning original slice", () => {
    const res = verifyEvidenceQuote(
      ECOM_REQUEST,
      "payment functionality. It should look"
    );
    expect(res).not.toBeNull();
    expect(res?.matchMode).toBe("whitespace_normalized");
    expect(res?.span.exactText).toBe(
      "payment functionality.\nIt should look"
    );
  });

  it("supports case-insensitive matching while preserving original casing", () => {
    const res = verifyEvidenceQuote(ECOM_REQUEST, "PAYMENT FUNCTIONALITY");
    expect(res).not.toBeNull();
    expect(res?.matchMode).toBe("case_insensitive");
    expect(res?.span.exactText).toBe("payment functionality");
  });

  it("rejects fabricated quotes", () => {
    expect(verifyEvidenceQuote(ECOM_REQUEST, "Stripe integration")).toBeNull();
    expect(verifyEvidenceQuote(ECOM_REQUEST, "admin dashboard")).toBeNull();
  });

  it("rejects ellipsis-stitched non-contiguous quotes", () => {
    expect(
      verifyEvidenceQuote(ECOM_REQUEST, "modern ... payment functionality")
    ).toBeNull();
  });
});

describe("validateAnalysisProposal", () => {
  it("blocks unverified AI quotes and keeps originalRequest verbatim", () => {
    const proposal: RawAnalysisProposal = {
      projectOverview: "Build an e-commerce website with payments.",
      confirmed: [
        {
          id: "c1",
          item: "E-commerce website",
          detail: "Explicitly stated.",
          category: "deliverable",
          evidence: "e-commerce website",
        },
        {
          id: "c2",
          item: "Stripe gateway",
          detail: "Hallucinated provider.",
          category: "feature",
          evidence: "Stripe checkout",
        },
      ],
      unclear: [
        {
          id: "u1",
          item: "Design direction",
          evidence: "modern",
          reason: "Subjective term.",
          risk: "medium",
          riskRationale: "Rework risk.",
          question: "Share reference sites?",
        },
        {
          id: "u2",
          item: "Fake ambiguity",
          evidence: "super fast loading",
          reason: "Not in source.",
          risk: "low",
          riskRationale: "Minor.",
          question: "How fast?",
        },
      ],
      missing: [
        {
          id: "m1",
          item: "Payment provider",
          reason: "Not specified.",
          risk: "high",
          riskRationale: "Architecture impact.",
          question: "Which payment provider?",
        },
      ],
    };

    const validated = validateAnalysisProposal(ECOM_REQUEST, proposal, META);
    expect(validated.originalRequest).toBe(ECOM_REQUEST);
    expect(validated.confirmed).toHaveLength(1);
    expect(validated.confirmed[0].item).toBe("E-commerce website");
    expect(validated.unclear).toHaveLength(1);
    expect(validated.unverifiedFindings).toHaveLength(2);
    expect(validated.validationStats.rejectedUnverifiedCount).toBe(2);
    expect(
      validated.unverifiedFindings.map((f) => f.proposedEvidence)
    ).toEqual(["Stripe checkout", "super fast loading"]);
  });

  it("verifies 100% of quotes in all built-in sample fixtures", () => {
    for (const sample of SAMPLE_REQUESTS) {
      const result = buildSampleAnalysis(sample);
      expect(result.unverifiedFindings).toHaveLength(0);
      expect(result.confirmed.length).toBeGreaterThan(0);
      expect(result.missing.length).toBeGreaterThan(0);
    }
  });
});

describe("buildHighlightSegments", () => {
  it("reconstructs originalRequest exactly even with overlapping spans", () => {
    const sample = buildSampleAnalysis(SAMPLE_REQUESTS[0]);
    const segments = buildHighlightSegments(
      sample.originalRequest,
      sample.confirmed,
      sample.unclear
    );
    const rebuilt = segments.map((s) => s.text).join("");
    expect(rebuilt).toBe(sample.originalRequest);
  });
});

describe("Provenance separation & clarification workflow", () => {
  it("keeps user clarifications strictly separate from original-source confirmed items", () => {
    const analysis = buildSampleAnalysis(SAMPLE_REQUESTS[0]);
    const clarifications: UserClarification[] = [
      {
        targetItemId: "miss-provider",
        targetKind: "missing",
        item: "Payment provider",
        question: "Which payment provider and currencies should be supported?",
        answer: "Stripe (USD and EUR)",
        answeredAt: "2026-12-27T01:00:00.000Z",
        provenance: "user_clarification",
      },
    ];

    const checklist = buildDeliverablesChecklist(analysis, clarifications);
    const originalConfirmed = checklist.filter(
      (line) => line.provenance === "original_confirmed"
    );
    const userClarified = checklist.filter(
      (line) => line.provenance === "user_clarification"
    );
    const unresolved = checklist.filter(
      (line) =>
        line.provenance === "unresolved" ||
        line.provenance === "original_unclear"
    );

    expect(originalConfirmed.map((l) => l.label)).not.toContain(
      "Payment provider"
    );
    expect(userClarified).toHaveLength(1);
    expect(userClarified[0].clarificationAnswer).toBe("Stripe (USD and EUR)");
    expect(unresolved.some((l) => l.label.includes("To be confirmed"))).toBe(
      true
    );

    const md = formatBriefAsMarkdown({
      analysis,
      editedOverview: analysis.projectOverview,
      clarifications,
    });
    expect(md).toContain("### Original-source confirmed");
    expect(md).toContain("### User clarifications");
    expect(md).toContain("Stripe (USD and EUR) *(User clarification)*");
    expect(md).toContain("## Original Client Request (Unchanged Source)");
  });

  it("prioritizes open questions high -> medium -> low and omits answered items from client copy", () => {
    const analysis = buildSampleAnalysis(SAMPLE_REQUESTS[0]);
    const clarifications: UserClarification[] = [
      {
        targetItemId: "miss-provider",
        targetKind: "missing",
        item: "Payment provider",
        question: "Which payment provider and currencies should be supported?",
        answer: "Razorpay",
        answeredAt: "2026-12-27T01:00:00.000Z",
        provenance: "user_clarification",
      },
    ];

    const ordered = buildPrioritizedQuestions(analysis, clarifications);
    const open = ordered.filter((q) => q.status === "open");
    expect(open[0].risk).toBe("high");
    expect(ordered[ordered.length - 1].status).toBe("answered");

    const clientCopy = formatQuestionsForClient(analysis, clarifications);
    expect(clientCopy).not.toContain("Which payment provider");
  });

  it("preserves user clarification provenance after AI re-analysis", () => {
    const nextAnalysis = buildSampleAnalysis(SAMPLE_REQUESTS[0]);
    const existing: UserClarification[] = [
      {
        targetItemId: "old-id-99",
        targetKind: "missing",
        item: "Payment provider",
        question: "Which payment provider?",
        answer: "Stripe",
        answeredAt: "2026-12-27T01:00:00.000Z",
        provenance: "user_clarification",
      },
    ];

    const reconciled = reconcileClarificationsAfterReanalysis(
      existing,
      nextAnalysis
    );
    expect(reconciled).toHaveLength(1);
    expect(reconciled[0].targetItemId).toBe("miss-provider");
    expect(reconciled[0].provenance).toBe("user_clarification");
  });

  it("fences user clarifications separately in the AI prompt", () => {
    const prompt = buildUserPrompt({
      originalRequest: ECOM_REQUEST,
      clarifications: [
        {
          targetItemId: "miss-provider",
          targetKind: "missing",
          item: "Payment provider",
          question: "Which payment provider?",
          answer: "Stripe",
        },
      ],
    });
    expect(prompt).toContain("ORIGINAL_CLIENT_REQUEST");
    expect(prompt).toContain("USER_CLARIFICATIONS_NOT_ORIGINAL_REQUEST");
  });
});
