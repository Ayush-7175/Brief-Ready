"use client";

import { useEffect, useState } from "react";
import { FileCheck2, RotateCcw } from "lucide-react";
import { reconcileClarificationsAfterReanalysis } from "@/lib/brief";
import { buildSampleAnalysis, type SampleRequest } from "@/lib/samples";
import type {
  AnalysisResult,
  QuestionEntry,
  UserClarification,
} from "@/lib/schema";
import { AnalysisView } from "./AnalysisView";
import { BriefView } from "./BriefView";
import { AnalysisViewSkeleton, BriefViewSkeleton } from "./LoadingSkeletons";
import { RequestInputView } from "./RequestInputView";

type Step = "input" | "analysis" | "brief";

interface HealthState {
  provider: string;
  model: string;
  configured: boolean;
}

export function BriefReadyApp() {
  const [step, setStep] = useState<Step>("input");
  const [requestText, setRequestText] = useState("");
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [editedOverview, setEditedOverview] = useState("");
  const [lastEditedAt, setLastEditedAt] = useState<string | null>(null);
  const [clarifications, setClarifications] = useState<UserClarification[]>([]);
  const [activeFindingId, setActiveFindingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(
    null
  );
  const [reanalyzeError, setReanalyzeError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthState | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HealthState | null) => {
        if (active && data) setHealth(data);
      })
      .catch(() => {
        // Leave health null silently; API route will surface any error cleanly.
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleAnalyze() {
    setError(null);
    setReanalyzeError(null);
    setIsLoading(true);
    const startedAt = Date.now();

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestText, clarifications: [] }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError({
          message: data.error ?? "Analysis failed. Please try again.",
          code: data.code,
        });
        return;
      }

      const next: AnalysisResult = data.analysis;
      setAnalysis(next);
      setEditedOverview(next.projectOverview);
      setLastEditedAt(new Date().toISOString());
      setClarifications([]);
      setActiveFindingId(null);
      setStep("analysis");
    } catch {
      setError({
        message: "Network error while contacting the analysis API. Try again.",
        code: "NETWORK_ERROR",
      });
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed < 1200) {
        await new Promise((resolve) => setTimeout(resolve, 1200 - elapsed));
      }
      setIsLoading(false);
    }
  }

  function handlePreviewSample(sample: SampleRequest) {
    setError(null);
    setReanalyzeError(null);
    setRequestText(sample.text);
    const next = buildSampleAnalysis(sample);
    setAnalysis(next);
    setEditedOverview(next.projectOverview);
    setLastEditedAt(new Date().toISOString());
    setClarifications([]);
    setActiveFindingId(null);
    setStep("analysis");
  }

  function handleChangeOverview(val: string) {
    setEditedOverview(val);
    setLastEditedAt(new Date().toISOString());
  }

  function handleSaveClarification(entry: QuestionEntry, answer: string) {
    const now = new Date().toISOString();
    setLastEditedAt(now);
    setClarifications((prev) => {
      const without = prev.filter((c) => c.targetItemId !== entry.targetItemId);
      return [
        ...without,
        {
          targetItemId: entry.targetItemId,
          targetKind: entry.targetKind,
          item: entry.item,
          question: entry.question,
          answer,
          answeredAt: now,
          provenance: "user_clarification",
        },
      ];
    });
  }

  function handleRemoveClarification(targetItemId: string) {
    setLastEditedAt(new Date().toISOString());
    setClarifications((prev) =>
      prev.filter((c) => c.targetItemId !== targetItemId)
    );
  }

  async function handleReanalyzeWithAI() {
    if (!analysis) return;
    setReanalyzeError(null);
    setIsReanalyzing(true);
    const startedAt = Date.now();

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestText: analysis.originalRequest,
          clarifications: clarifications.map((c) => ({
            targetItemId: c.targetItemId,
            targetKind: c.targetKind,
            item: c.item,
            question: c.question,
            answer: c.answer,
          })),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setReanalyzeError(data.error ?? "Re-analysis failed.");
        return;
      }

      const next: AnalysisResult = data.analysis;
      setAnalysis(next);
      setLastEditedAt(new Date().toISOString());
      setClarifications((prev) =>
        reconcileClarificationsAfterReanalysis(prev, next)
      );
      setActiveFindingId(null);
    } catch {
      setReanalyzeError("Network error during AI re-analysis.");
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed < 1200) {
        await new Promise((resolve) => setTimeout(resolve, 1200 - elapsed));
      }
      setIsReanalyzing(false);
    }
  }

  function handleReset() {
    setStep("input");
    setAnalysis(null);
    setEditedOverview("");
    setLastEditedAt(null);
    setClarifications([]);
    setActiveFindingId(null);
    setError(null);
    setReanalyzeError(null);
    setRequestText("");
  }

  const steps: Array<{ id: Step; label: string; enabled: boolean }> = [
    { id: "input", label: "Request", enabled: true },
    { id: "analysis", label: "Analysis", enabled: Boolean(analysis) },
    { id: "brief", label: "Brief", enabled: Boolean(analysis) },
  ];

  const providerLabel = health
    ? `${health.provider} · ${health.model}`
    : "OpenAI";
  const providerEnvHint =
    health?.provider === "Cloudflare Workers AI"
      ? "CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN"
      : "OPENAI_API_KEY";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setStep(analysis ? "analysis" : "input")}
            className="flex items-center gap-2 text-left"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink text-white">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-editorial text-xl font-medium tracking-[-0.02em] text-ink">
              BriefReady
            </span>
          </button>

          <nav aria-label="Workflow steps" className="hidden sm:flex items-center gap-1 rounded-lg border border-line bg-subtle/70 p-1">
            {steps.map((item, idx) => {
              const isCurrent = step === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!item.enabled}
                  aria-current={isCurrent ? "step" : undefined}
                  onClick={() => setStep(item.id)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    isCurrent
                      ? "bg-paper text-ink shadow-xs"
                      : item.enabled
                      ? "text-ink-muted hover:text-ink"
                      : "cursor-not-allowed text-ink-soft/60"
                  }`}
                >
                  <span className="mr-1.5 font-mono text-[10px] text-ink-soft">
                    {idx + 1}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            {analysis?.provider.mode === "sample" && (
              <span className="hidden md:inline-flex items-center rounded-full border border-unclear-border bg-unclear-bg px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-unclear-ink">
                Sample preview · not live AI
              </span>
            )}
            {analysis && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-paper px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                New request
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {isLoading ? (
          <AnalysisViewSkeleton />
        ) : (
          <>
            {step === "input" && (
              <RequestInputView
                requestText={requestText}
                onChangeText={setRequestText}
                onAnalyze={handleAnalyze}
                onPreviewSample={handlePreviewSample}
                isLoading={isLoading}
                error={error}
                providerConfigured={health ? health.configured : null}
                providerLabel={providerLabel}
                providerEnvHint={providerEnvHint}
              />
            )}

            {step === "analysis" && analysis && (
              <AnalysisView
                analysis={analysis}
                clarifications={clarifications}
                activeFindingId={activeFindingId}
                onSelectFinding={setActiveFindingId}
                onBackToInput={() => setStep("input")}
                onContinueToBrief={() => setStep("brief")}
                onSaveClarification={(entry) => {
                  const { answer, ...rest } = entry;
                  handleSaveClarification(rest as QuestionEntry, answer);
                }}
                onRemoveClarification={handleRemoveClarification}
              />
            )}

            {step === "brief" && analysis && (
              isReanalyzing ? (
                <BriefViewSkeleton />
              ) : (
                <BriefView
                  analysis={analysis}
                  editedOverview={editedOverview}
                  onChangeOverview={handleChangeOverview}
                  clarifications={clarifications}
                  lastEditedAt={lastEditedAt}
                  onSaveClarification={handleSaveClarification}
                  onRemoveClarification={handleRemoveClarification}
                  onReanalyzeWithAI={handleReanalyzeWithAI}
                  isReanalyzing={isReanalyzing}
                  reanalyzeError={reanalyzeError}
                  canUseLiveAI={Boolean(health?.configured)}
                  providerEnvHint={providerEnvHint}
                  activeFindingId={activeFindingId}
                  onSelectFinding={setActiveFindingId}
                  onBackToAnalysis={() => setStep("analysis")}
                />
              )
            )}
          </>
        )}
      </main>

      <footer className="border-t border-line bg-paper/60 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 text-[11px] text-ink-soft sm:px-6">
          <span>
            BriefReady — Distinguishes original-source facts, vague phrasing, user
            clarifications, and open decisions.
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.06em]">
            Quotes validated deterministically
          </span>
        </div>
      </footer>
    </div>
  );
}
