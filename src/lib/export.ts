import {
  buildDeliverablesChecklist,
  buildPrioritizedQuestions,
} from "./brief";
import type { AnalysisResult, UserClarification } from "./schema";

export interface BriefExportInput {
  analysis: AnalysisResult;
  editedOverview: string;
  clarifications: UserClarification[];
  lastEditedAt?: string | null;
  checkedOverrides?: Record<string, boolean>;
}

export interface ClientReadyBriefContent {
  title: string;
  overview: string;
  lastEditedText?: string;
  confirmed: Array<{ label: string; checked: boolean }>;
  clarified: Array<{ item: string; answer: string; checked: boolean }>;
  openItems: Array<{ label: string; checked: boolean }>;
  openQuestions: string[];
}

/** Formats an ISO timestamp for exports deterministically (UTC). */
export function formatEditTimestamp(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  })} UTC`;
}

/**
 * Formats a timestamp for in-app display using the viewer's local timezone.
 * Call only in client-side rendering contexts (or with suppressHydrationWarning).
 */
export function formatEditTimestampLocal(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/**
 * Builds the client-facing brief content. Intentionally excludes internal risk
 * labels, risk rationales, validator notes, unverified/rejected AI findings,
 * and the original-source audit trail.
 */
export function buildClientReadyBriefContent(
  input: BriefExportInput
): ClientReadyBriefContent {
  const { analysis, editedOverview, clarifications, lastEditedAt, checkedOverrides } = input;
  const deliverables = buildDeliverablesChecklist(analysis, clarifications);
  const openQuestions = buildPrioritizedQuestions(analysis, clarifications)
    .filter((q) => q.status === "open")
    .map((q) => q.question);
  const checkedFor = (line: { id: string; checked: boolean }) =>
    checkedOverrides?.[line.id] ?? line.checked;

  return {
    title: "Project Brief",
    overview: editedOverview.trim() || analysis.projectOverview,
    lastEditedText: formatEditTimestamp(lastEditedAt) ?? undefined,
    confirmed: deliverables
      .filter((d) => d.provenance === "original_confirmed")
      .map((d) => ({ label: d.label, checked: checkedFor(d) })),
    clarified: deliverables
      .filter((d) => d.provenance === "user_clarification")
      .map((d) => ({
        item: d.label,
        answer: d.clarificationAnswer ?? "",
        checked: checkedFor(d),
      })),
    openItems: deliverables
      .filter(
        (d) => d.provenance === "unresolved" || d.provenance === "original_unclear"
      )
      .map((d) => ({
        label: d.label.replace(/\s+—\s+To be confirmed$/, ""),
        checked: checkedFor(d),
      })),
    openQuestions,
  };
}

export function formatClientReadyBriefMarkdown(input: BriefExportInput): string {
  const content = buildClientReadyBriefContent(input);
  const lines: string[] = ["# Project Brief", ""];

  if (content.lastEditedText) {
    lines.push(`*Last edited: ${content.lastEditedText}*`, "");
  }

  lines.push("## Project Overview", content.overview, "");

  lines.push("## Confirmed Requirements");
  if (content.confirmed.length === 0) {
    lines.push("- None confirmed yet.");
  } else {
    content.confirmed.forEach(({ label, checked }) =>
      lines.push(`- [${checked ? "x" : " "}] ${label}`)
    );
  }
  lines.push("");

  lines.push("## Your Confirmed Details");
  if (content.clarified.length === 0) {
    lines.push("- None recorded yet.");
  } else {
    content.clarified.forEach(({ item, answer, checked }) =>
      lines.push(`- [${checked ? "x" : " "}] **${item}:** ${answer}`)
    );
  }
  lines.push("");

  lines.push("## Still To Be Confirmed");
  if (content.openItems.length === 0) {
    lines.push("- Nothing outstanding.");
  } else {
    content.openItems.forEach(({ label, checked }) =>
      lines.push(`- [${checked ? "x" : " "}] ${label}`)
    );
  }
  lines.push("");

  lines.push("## Open Questions");
  if (content.openQuestions.length === 0) {
    lines.push("- No open questions remaining.");
  } else {
    content.openQuestions.forEach((question, idx) =>
      lines.push(`${idx + 1}. ${question}`)
    );
  }

  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Minimal, dependency-free DOCX (OOXML + uncompressed ZIP) builder
// ---------------------------------------------------------------------------

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

interface DocxParagraphOptions {
  bold?: boolean;
  size?: number; // half-points
  color?: string; // hex without #
  spaceAfter?: number; // twips
  spaceBefore?: number;
  keepNext?: boolean;
}

function docxParagraph(text: string, opts: DocxParagraphOptions = {}): string {
  const pPrParts: string[] = [];
  if (opts.spaceBefore !== undefined || opts.spaceAfter !== undefined) {
    pPrParts.push(
      `<w:spacing${
        opts.spaceBefore !== undefined ? ` w:before="${opts.spaceBefore}"` : ""
      }${opts.spaceAfter !== undefined ? ` w:after="${opts.spaceAfter}"` : ""}/>`
    );
  }
  if (opts.keepNext) {
    pPrParts.push("<w:keepNext/>");
  }
  const pPr = pPrParts.length > 0 ? `<w:pPr>${pPrParts.join("")}</w:pPr>` : "";

  if (!text) {
    return `<w:p>${pPr}</w:p>`;
  }

  const rPrParts: string[] = [];
  if (opts.bold) rPrParts.push("<w:b/><w:bCs/>");
  if (opts.size) {
    rPrParts.push(`<w:sz w:val="${opts.size}"/><w:szCs w:val="${opts.size}"/>`);
  }
  if (opts.color) rPrParts.push(`<w:color w:val="${opts.color}"/>`);
  const rPr = rPrParts.length > 0 ? `<w:rPr>${rPrParts.join("")}</w:rPr>` : "";

  return `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(
    text
  )}</w:t></w:r></w:p>`;
}

function buildDocumentXml(input: BriefExportInput): string {
  const content = buildClientReadyBriefContent(input);
  const paragraphs: string[] = [
    docxParagraph(content.title, {
      bold: true,
      size: 44,
      color: "142030",
      spaceAfter: 80,
    }),
  ];

  if (content.lastEditedText) {
    paragraphs.push(
      docxParagraph(`Last edited: ${content.lastEditedText}`, {
        size: 18,
        color: "6C7A8D",
        spaceAfter: 240,
      })
    );
  }

  const sectionHeading = (title: string) =>
    docxParagraph(title, {
      bold: true,
      size: 28,
      color: "1D4E89",
      spaceBefore: 240,
      spaceAfter: 100,
      keepNext: true,
    });

  paragraphs.push(sectionHeading("Project Overview"));
  paragraphs.push(docxParagraph(content.overview, { size: 22, color: "142030" }));

  paragraphs.push(sectionHeading("Confirmed Requirements"));
  if (content.confirmed.length === 0) {
    paragraphs.push(docxParagraph("None confirmed yet.", { size: 22, color: "526072" }));
  } else {
    content.confirmed.forEach(({ label, checked }) =>
      paragraphs.push(
        docxParagraph(`${checked ? "\u2713" : "\u25CB"} ${label}`, {
          size: 22,
          color: "142030",
          spaceAfter: 60,
        })
      )
    );
  }

  paragraphs.push(sectionHeading("Your Confirmed Details"));
  if (content.clarified.length === 0) {
    paragraphs.push(docxParagraph("None recorded yet.", { size: 22, color: "526072" }));
  } else {
    content.clarified.forEach(({ item, answer, checked }) => {
      paragraphs.push(
        docxParagraph(`${checked ? "\u2713" : "\u25CB"} ${item}:`, {
          bold: true,
          size: 22,
          color: "1A497A",
          spaceAfter: 0,
        })
      );
      paragraphs.push(docxParagraph(answer, { size: 22, color: "142030", spaceAfter: 80 }));
    });
  }

  paragraphs.push(sectionHeading("Still To Be Confirmed"));
  if (content.openItems.length === 0) {
    paragraphs.push(docxParagraph("Nothing outstanding.", { size: 22, color: "526072" }));
  } else {
    content.openItems.forEach(({ label, checked }) =>
      paragraphs.push(
        docxParagraph(`${checked ? "\u2713" : "\u25CB"} ${label}`, {
          size: 22,
          color: "142030",
          spaceAfter: 60,
        })
      )
    );
  }

  paragraphs.push(sectionHeading("Open Questions"));
  if (content.openQuestions.length === 0) {
    paragraphs.push(docxParagraph("No open questions remaining.", { size: 22, color: "526072" }));
  } else {
    content.openQuestions.forEach((question, idx) =>
      paragraphs.push(
        docxParagraph(`${idx + 1}. ${question}`, {
          size: 22,
          color: "142030",
          spaceAfter: 80,
        })
      )
    );
  }

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    `<w:body>${paragraphs.join("")}` +
    `<w:sectPr>` +
    `<w:pgSz w:w="11906" w:h="16838"/>` +
    `<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/>` +
    `</w:sectPr>` +
    `</w:body></w:document>`
  );
}

const CONTENT_TYPES_XML =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
  `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
  `<Default Extension="xml" ContentType="application/xml"/>` +
  `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
  `</Types>`;

const ROOT_RELS_XML =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
  `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
  `</Relationships>`;

const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeU16(view: DataView, offset: number, value: number) {
  view.setUint16(offset, value, true);
}

function writeU32(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value >>> 0, true);
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Builds an uncompressed (stored) ZIP archive — valid for DOCX packages. */
function buildZip(entries: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  // Fixed DOS date/time so output is deterministic: 2026-01-01 00:00:00
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const localView = new DataView(localHeader.buffer);
    writeU32(localView, 0, 0x04034b50);
    writeU16(localView, 4, 20);
    writeU16(localView, 6, 0);
    writeU16(localView, 8, 0);
    writeU16(localView, 10, dosTime);
    writeU16(localView, 12, dosDate);
    writeU32(localView, 14, crc);
    writeU32(localView, 18, data.length);
    writeU32(localView, 22, data.length);
    writeU16(localView, 26, nameBytes.length);
    writeU16(localView, 28, 0);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(centralHeader.buffer);
    writeU32(centralView, 0, 0x02014b50);
    writeU16(centralView, 4, 20);
    writeU16(centralView, 6, 20);
    writeU16(centralView, 8, 0);
    writeU16(centralView, 10, 0);
    writeU16(centralView, 12, dosTime);
    writeU16(centralView, 14, dosDate);
    writeU32(centralView, 16, crc);
    writeU32(centralView, 20, data.length);
    writeU32(centralView, 24, data.length);
    writeU16(centralView, 28, nameBytes.length);
    writeU16(centralView, 30, 0);
    writeU16(centralView, 32, 0);
    writeU16(centralView, 34, 0);
    writeU16(centralView, 36, 0);
    writeU32(centralView, 38, 0);
    writeU32(centralView, 42, localOffset);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    localOffset += localHeader.length + data.length;
  }

  const centralDirectory = concatBytes(centralParts);
  const localSection = concatBytes(localParts);

  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  writeU32(eocdView, 0, 0x06054b50);
  writeU16(eocdView, 4, 0);
  writeU16(eocdView, 6, 0);
  writeU16(eocdView, 8, entries.length);
  writeU16(eocdView, 10, entries.length);
  writeU32(eocdView, 12, centralDirectory.length);
  writeU32(eocdView, 16, localSection.length);
  writeU16(eocdView, 20, 0);

  return concatBytes([localSection, centralDirectory, eocd]);
}

export function buildClientReadyDocx(input: BriefExportInput): Uint8Array {
  const encoder = new TextEncoder();
  const files = [
    { name: "[Content_Types].xml", data: encoder.encode(CONTENT_TYPES_XML) },
    { name: "_rels/.rels", data: encoder.encode(ROOT_RELS_XML) },
    {
      name: "word/document.xml",
      data: encoder.encode(buildDocumentXml(input)),
    },
  ];
  return buildZip(files);
}

// ---------------------------------------------------------------------------
// Browser download helpers
// ---------------------------------------------------------------------------

function triggerDownload(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadMarkdownBrief(
  input: BriefExportInput,
  filename = "project-brief.md"
) {
  const markdown = formatClientReadyBriefMarkdown(input);
  triggerDownload(
    filename,
    new Blob([markdown], { type: "text/markdown;charset=utf-8" })
  );
}

export function downloadDocxBrief(
  input: BriefExportInput,
  filename = "project-brief.docx"
) {
  const bytes = buildClientReadyDocx(input);
  const arrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  triggerDownload(
    filename,
    new Blob([arrayBuffer], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    })
  );
}

export function printBriefPdf() {
  if (typeof window !== "undefined") {
    window.print();
  }
}
