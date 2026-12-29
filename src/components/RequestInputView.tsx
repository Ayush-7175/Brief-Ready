"use client";

import { useCallback, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  FileText,
  GitBranch,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { SAMPLE_REQUESTS, type SampleRequest } from "@/lib/samples";
import MagicBento, { type MagicBentoItem } from "./MagicBento";

interface RequestInputViewProps {
  requestText: string;
  onChangeText: (value: string) => void;
  onAnalyze: () => void;
  onPreviewSample: (sample: SampleRequest) => void;
  isLoading: boolean;
  error: { message: string; code?: string } | null;
  providerConfigured: boolean | null;
  providerLabel: string;
  providerEnvHint: string;
}

const PIPELINE_STEPS = [
  { label: "Preserve original request", tag: "raw" },
  { label: "Extract facts & ambiguities", tag: "ai" },
  { label: "Verify exact source quotes", tag: "det." },
  { label: "Build editable brief", tag: "draft" },
];

export function RequestInputView({
  requestText,
  onChangeText,
  onAnalyze,
  onPreviewSample,
  isLoading,
  error,
  providerConfigured,
  providerLabel,
  providerEnvHint,
}: RequestInputViewProps) {
  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  const charCount = requestText.length;
  const wordCount = requestText.trim().split(/\s+/).filter(Boolean).length;
  const isTooShort = requestText.trim().length > 0 && requestText.trim().length < 10;
  const isTooLong = charCount > 12000;
  const canSubmit = requestText.trim().length >= 10 && !isTooLong && !isLoading;

  const matchingSample = SAMPLE_REQUESTS.find(
    (s) => s.text.trim() === requestText.trim()
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      const file = e.dataTransfer.files[0];
      if (!file) return;
      if (!file.name.match(/\.(txt|md)$/i)) {
        setFileName(null);
        return;
      }
      setFileName(file.name);
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string | null;
        if (text) {
          onChangeText(text);
        }
      };
      reader.readAsText(file);
    },
    [onChangeText]
  );

  const heroItems = useMemo<MagicBentoItem[]>(
    () => [
      {
        id: "evidence-guardrail",
        colSpan: 1,
        rowSpan: 1,
        label: "Guardrail",
        icon: <ShieldCheck className="h-4 w-4 text-confirmed-ink" aria-hidden="true" />,
        title: "Verified quotes only",
        description: "Unmatched AI quotes are blocked automatically.",
        visual: (
          <div className="flex flex-col gap-2">
            <div className="magic-bento__tile flex items-center justify-between gap-2 px-2.5 py-2 text-[11px]">
              <span className="truncate font-mono text-confirmed-ink">
                &ldquo;payment functionality&rdquo;
              </span>
              <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-confirmed-ink text-white">
                <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
              </span>
            </div>
            <div className="magic-bento__well flex items-center justify-between gap-2 px-2.5 py-2 text-[11px] opacity-80">
              <span className="truncate font-mono line-through text-missing-ink">
                &ldquo;Stripe checkout&rdquo;
              </span>
              <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-missing-ink text-white">
                <X className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
              </span>
            </div>
          </div>
        ),
      },
      {
        id: "provenance-model",
        colSpan: 1,
        rowSpan: 1,
        label: "Provenance",
        icon: <Layers className="h-4 w-4 text-accent" aria-hidden="true" />,
        title: "Four explicit states",
        description: "Your answers never rewrite client wording.",
        visual: (
          <div className="grid grid-cols-2 gap-1.5">
            <span className="rounded-md border border-confirmed-border bg-confirmed-bg px-2 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.04em] text-confirmed-ink">
              Client stated
            </span>
            <span className="rounded-md border border-unclear-border bg-unclear-bg px-2 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.04em] text-unclear-ink">
              Unclear
            </span>
            <span className="rounded-md border border-user-border bg-user-bg px-2 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.04em] text-user-ink">
              User added
            </span>
            <span className="rounded-md border border-missing-border bg-missing-bg px-2 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.04em] text-missing-ink">
              Unresolved
            </span>
          </div>
        ),
      },
      {
        id: "pipeline-flow",
        colSpan: 2,
        rowSpan: 1,
        label: "Workflow",
        icon: <GitBranch className="h-4 w-4 text-accent" aria-hidden="true" />,
        title: "Deterministic audit pipeline",
        description: "LLM proposes findings; our validator enforces exact source truth.",
        visual: (
          <div
            className="magic-bento__flow"
            style={{ ["--n" as string]: PIPELINE_STEPS.length } as React.CSSProperties}
          >
            <ol className="magic-bento__steps magic-bento__well !py-1">
              <span className="magic-bento__rail !top-3.5 !bottom-3.5" aria-hidden="true">
                <span className="magic-bento__rail-fill" />
              </span>
              {PIPELINE_STEPS.map((step, index) => (
                <li
                  key={step.label}
                  className="magic-bento__step !h-[22px] !text-[11px]"
                  style={{ ["--i" as string]: index } as React.CSSProperties}
                >
                  <span className="magic-bento__status">
                    <span className="magic-bento__pending" />
                    <span className="magic-bento__spinner" />
                    <span className="magic-bento__done">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                  </span>
                  <span className="truncate">{step.label}</span>
                  <span className="magic-bento__step-time font-mono !text-[10px] uppercase">
                    {step.tag}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ),
      },
    ],
    [PIPELINE_STEPS]
  );

  const sampleItems = useMemo<MagicBentoItem[]>(
    () =>
      SAMPLE_REQUESTS.map((sample) => ({
        id: sample.id,
        selectable: false,
        content: (
          <div className="flex h-full flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="magic-bento__tile grid h-6 w-6 place-items-center text-ink-muted">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="text-[13.5px] font-semibold text-ink">
                  {sample.label}
                </span>
              </div>
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                {sample.shortDesc}
              </p>
              <p className="mt-2 line-clamp-2 rounded-md border border-line bg-canvas/60 px-2.5 py-1.5 font-mono text-[10.5px] leading-snug text-ink-soft">
                &ldquo;{sample.text.split("\n")[0]}&rdquo;
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeText(sample.text);
                }}
                className="rounded-md border border-line-strong bg-paper px-2.5 py-1 text-[11.5px] font-medium text-ink hover:bg-subtle transition-colors"
              >
                Load text
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPreviewSample(sample);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-accent/30 bg-accent-soft px-2.5 py-1 text-[11.5px] font-medium text-accent hover:border-accent/60 transition-colors"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Sample preview
              </button>
            </div>
          </div>
        ),
      })),
    [onChangeText, onPreviewSample]
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
      <header className="mb-10 max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent-soft px-3 py-1 mb-4">
          <span className="h-2 w-2 rounded-full bg-accent animate-pulse" aria-hidden="true" />
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-accent">
            Pre-development requirements audit
          </p>
        </div>
        <h1 className="font-editorial text-[40px] font-medium tracking-[-0.02em] text-ink sm:text-[48px] sm:leading-[1.08]">
          Turn a client request into an evidence-backed project brief.
        </h1>
        <p className="mt-4 max-w-xl text-[15.5px] leading-[1.55] text-ink-muted">
          Paste the client&apos;s message. BriefReady separates confirmed scope, vague
          wording, and missing decisions — with every quote checked against the source.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left column: Request editor */}
        <div className="lg:col-span-7 space-y-6">
          {/* Drag-and-drop + file upload */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`drop-zone ${dragActive ? "drag-active" : ""} p-4 ${fileName ? "border-accent bg-accent-soft/30" : ""} relative`}
            role="button"
            tabIndex={0}
            aria-label="Drop a .txt or .md file here, or click to browse"
          >
            <div className="flex flex-col items-center justify-center gap-3 text-center">
              <Upload className="h-6 w-6 text-ink-muted" aria-hidden="true" />
              <span className="text-sm font-medium text-ink">
                {fileName ? (
                  <span className="font-mono text-accent">{fileName}</span>
                ) : (
                  "Drop a .txt or .md file here"
                )}
              </span>
              {fileName ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFileName(null);
                    onChangeText("");
                  }}
                  className="rounded-md border border-line bg-paper px-2.5 py-1 text-[11px] font-medium text-ink-muted hover:bg-subtle transition-colors"
                >
                  Remove
                </button>
              ) : (
                <p className="text-xs text-ink-soft">
                  Or paste directly into the editor below
                </p>
              )}
            </div>
          </div>

          {/* Textarea editor */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="client-request-input"
                className="text-sm font-semibold text-ink"
              >
                Client project request
              </label>
              <span className="font-mono text-[11px] text-ink-soft">
                {charCount.toLocaleString()} chars &middot; {wordCount.toLocaleString()} words / 12,000 chars
              </span>
            </div>

            <textarea
              id="client-request-input"
              value={requestText}
              onChange={(e) => {
                setFileName(null);
                onChangeText(e.target.value);
              }}
              placeholder={`Paste the client's original message verbatim...\n\nExample: "Need a modern e-commerce site with payments, ASAP."`}
              className="min-h-[200px] w-full resize-none rounded-xl border border-line bg-canvas/55 px-4 py-3.5 text-[14.5px] leading-[1.65] text-ink placeholder:text-ink-soft/80 focus:border-accent focus:bg-paper focus:outline-none focus:ring-2 focus:ring-accent/15"
            />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
              <span className="inline-flex items-center gap-1.5 text-ink-soft">
                <ShieldCheck className="h-3.5 w-3.5 text-confirmed-ink" aria-hidden="true" />
                Original wording is preserved unchanged.
              </span>
              {isTooShort && (
                <span className="font-medium text-missing-ink">
                  Enter at least 10 characters.
                </span>
              )}
              {isTooLong && (
                <span className="font-medium text-missing-ink">
                  Maximum 12,000 characters.
                </span>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="mt-3 flex flex-col gap-2.5 rounded-xl border border-missing-border bg-missing-bg/85 p-3 text-xs text-missing-ink sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex gap-2">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <p className="leading-snug text-ink">
                    <strong className="text-missing-ink">
                      {error.code === "PROVIDER_NOT_CONFIGURED"
                        ? "Provider not configured: "
                        : "Error: "}
                    </strong>
                    {error.message}
                  </p>
                </div>
                {error.code === "PROVIDER_NOT_CONFIGURED" && (
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewSample(matchingSample ?? SAMPLE_REQUESTS[0])
                    }
                    className="shrink-0 rounded-md border border-accent bg-paper px-2.5 py-1 text-[11px] font-semibold text-accent hover:bg-accent-soft transition-colors"
                  >
                    Preview sample
                  </button>
                )}
              </div>
            )}

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3.5">
              <span
                className="min-w-0 text-[11px] leading-snug text-ink-soft"
                title={
                  providerConfigured === false
                    ? `Add ${providerEnvHint} to .env.local to enable live analysis.`
                    : undefined
                }
              >
                {providerConfigured === false ? (
                  <>
                    Offline preview ready &middot; Set{" "}
                    <code className="font-mono text-ink">{providerEnvHint}</code>{" "}
                    in .env.local for live AI
                  </>
                ) : (
                  <>
                    Provider:{" "}
                    <strong className="font-medium text-ink">{providerLabel}</strong>
                  </>
                )}
              </span>

              <button
                type="button"
                onClick={onAnalyze}
                disabled={!canSubmit}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    Analyze request
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right column: concise visual summary */}
        <div className="lg:col-span-5">
          <MagicBento
            items={heroItems}
            columns={2}
            rowHeight={216}
            gap={10}
            radius={16}
            theme="light"
            glowColor="#1d4e89"
            enableBorderGlow
            enableSpotlight
            spotlightRadius={260}
            clickEffect
            textAutoHide={false}
            intro
          />
        </div>
      </div>

      <section aria-label="Sample client requests" className="mt-12">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-ink-muted">
            Try a realistic sample request
          </h2>
          <span className="text-xs text-ink-soft">
            Load one into the editor or preview an offline result
          </span>
        </div>

        <MagicBento
          items={sampleItems}
          columns={3}
          rowHeight={176}
          autoRows="auto"
          gap={12}
          radius={18}
          theme="light"
          glowColor="#1d4e89"
          enableBorderGlow
          enableSpotlight
          spotlightRadius={280}
          enableTilt
          clickEffect
          textAutoHide={false}
          intro
        />
      </section>
    </div>
  );
}
