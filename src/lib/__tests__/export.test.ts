import { describe, expect, it } from "vitest";
import { buildDeliverablesChecklist } from "../brief";
import {
  buildClientReadyBriefContent,
  buildClientReadyDocx,
  formatClientReadyBriefMarkdown,
} from "../export";
import { buildSampleAnalysis, SAMPLE_REQUESTS } from "../samples";
import type { UserClarification } from "../schema";

const LAST_EDITED = "2026-12-30T10:15:00.000Z";

function fixture() {
  const analysis = buildSampleAnalysis(SAMPLE_REQUESTS[0]);
  const clarifications: UserClarification[] = [
    {
      targetItemId: "miss-provider",
      targetKind: "missing",
      item: "Payment provider",
      question: "Which payment provider and currencies should be supported?",
      answer: "Stripe (USD and EUR)",
      answeredAt: LAST_EDITED,
      provenance: "user_clarification",
    },
  ];
  return {
    analysis,
    editedOverview: "Custom overview edited by the freelancer.",
    clarifications,
    lastEditedAt: LAST_EDITED,
  };
}

describe("client-ready brief content", () => {
  it("includes overview, confirmed, clarified, unresolved, and open questions", () => {
    const content = buildClientReadyBriefContent(fixture());
    expect(content.overview).toBe("Custom overview edited by the freelancer.");
    expect(content.confirmed.length).toBeGreaterThan(0);
    expect(content.clarified).toEqual([
      {
        item: "Payment provider",
        answer: "Stripe (USD and EUR)",
        checked: true,
      },
    ]);
    expect(content.confirmed.every((item) => item.checked)).toBe(true);
    expect(content.openItems.every((item) => item.checked === false)).toBe(true);
    expect(content.openQuestions.length).toBeGreaterThan(0);
    expect(content.openItems.some((item) => item.label.includes("To be confirmed"))).toBe(
      false
    );
    expect(content.lastEditedText).toBeTruthy();
  });

  it("markdown export hides internal risk labels, validator notes, and source audit", () => {
    const markdown = formatClientReadyBriefMarkdown(fixture());
    expect(markdown).toContain("# Project Brief");
    expect(markdown).toContain("## Confirmed Requirements");
    expect(markdown).toContain("**Payment provider:** Stripe (USD and EUR)");
    expect(markdown).toContain("Last edited:");
    // Internal-only artifacts must not leak into the client-ready export.
    expect(markdown).not.toMatch(/HIGH RISK|MEDIUM RISK|LOW RISK/i);
    expect(markdown).not.toContain("Why it matters");
    expect(markdown).not.toContain("Original Client Request");
    expect(markdown).not.toContain("Evidence:");
    expect(markdown).not.toContain("Language model");
    expect(markdown).not.toContain("deterministically");
    expect(markdown).not.toContain("Sample offline preview");
  });

  it("docx builder produces a valid ZIP container with the client-ready document", () => {
    const bytes = buildClientReadyDocx(fixture());
    // ZIP local file header signature
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);

    const text = new TextDecoder().decode(bytes);
    expect(text).toContain("[Content_Types].xml");
    expect(text).toContain("word/document.xml");
    expect(text).toContain("_rels/.rels");
    expect(text).toContain("Project Overview");
    expect(text).toContain("Custom overview edited by the freelancer.");
    expect(text).toContain("Stripe (USD and EUR)");
    expect(text).not.toContain("HIGH RISK");
    expect(text).not.toContain("Why it matters");

    // EOCD signature present at the end of the archive
    expect(text).toContain("PK\u0005\u0006");
  });

  it("reflects manual checklist toggles in markdown and docx exports", () => {
    const base = fixture();
    const deliverables = buildDeliverablesChecklist(
      base.analysis,
      base.clarifications
    );
    const confirmedLine = deliverables.find(
      (d) => d.provenance === "original_confirmed"
    )!;
    const openLine = deliverables.find(
      (d) =>
        d.provenance === "unresolved" || d.provenance === "original_unclear"
    )!;
    const openLabel = openLine.label.replace(/\s+—\s+To be confirmed$/, "");
    const overrides = {
      [confirmedLine.id]: false,
      [openLine.id]: true,
    };

    const markdown = formatClientReadyBriefMarkdown({
      ...base,
      checkedOverrides: overrides,
    });
    expect(markdown).toContain(`- [ ] ${confirmedLine.label}`);
    expect(markdown).toContain(`- [x] ${openLabel}`);

    const docxText = new TextDecoder().decode(
      buildClientReadyDocx({ ...base, checkedOverrides: overrides })
    );
    expect(docxText).toContain(`\u25CB ${confirmedLine.label}`);
    expect(docxText).toContain(`\u2713 ${openLabel}`);
  });
});
