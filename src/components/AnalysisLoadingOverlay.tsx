"use client";

import { Loader2, ShieldCheck } from "lucide-react";
import FaultyTerminal from "./FaultyTerminal";

interface AnalysisLoadingOverlayProps {
  mode: "analyze" | "reanalyze";
}

export function AnalysisLoadingOverlay({ mode }: AnalysisLoadingOverlayProps) {
  const isReanalyze = mode === "reanalyze";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/90 backdrop-blur-[2px]"
    >
      {/* FaultyTerminal fills the background strictly during analysis loading */}
      <div
        className="pointer-events-auto absolute inset-0"
        style={{ width: "100%", height: "100%" }}
      >
        <FaultyTerminal
          tint="#000000"
          lightMode
          glyphs="characters"
          scale={1.5}
          digitSize={1.2}
          timeScale={0.22}
          brightness={0.75}
          glow={0.5}
          persistence={0.5}
          mouseStrength={0.5}
          mouseGlow={0.6}
          curvature={0.1}
          vignette={0.25}
          clickEffect="glitch"
        />
      </div>

      {/* Crisp floating status card kept legible over the animated terminal */}
      <div className="relative z-10 mx-4 w-full max-w-md rounded-2xl border border-line-strong bg-paper/92 p-6 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-accent">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>{isReanalyze ? "Re-analysis running" : "Analysis running"}</span>
        </div>

        <h2 className="mt-2 font-editorial text-2xl font-medium tracking-[-0.015em] text-ink">
          {isReanalyze
            ? "Re-checking brief with clarifications…"
            : "Auditing client request…"}
        </h2>

        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-muted">
          {isReanalyze
            ? "Preserving your original request unchanged while checking if your recorded answers introduce any new follow-up gaps."
            : "Separating explicit requirements, ambiguous phrasing, and missing decisions before validating every quote deterministically."}
        </p>

        <div className="mt-4 flex items-center gap-2 rounded-lg border border-confirmed-border/80 bg-confirmed-bg/70 px-3 py-2 text-xs text-confirmed-ink">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Unverified AI quotes are blocked automatically before results appear.
          </span>
        </div>
      </div>
    </div>
  );
}
