"use client";

import { useEffect, useState } from "react";
import { FileCheck2 } from "lucide-react";
import GradientASCII from "./reactbits/GradientASCII/GradientASCII";

const INTRO_TOTAL_MS = 800;
const FONT_WAIT_MS = 220;
const MIN_DISMISS_WAIT_MS = 180;
const FADE_MS = 220;

/**
 * A brief, once-per-session page-load intro backed by React Bits'
 * GradientASCII canvas. The initial shell is server-rendered and revealed
 * before paint by the bootstrap script in the root layout; the WebGL canvas
 * only mounts on a first visit and is skipped under reduced motion.
 */
export function InitialLoadOverlay() {
  const [mounted, setMounted] = useState(true);
  const [canvasActive, setCanvasActive] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const status = root.dataset.intro;
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (status !== "show" || reduceMotion) {
      setMounted(false);
      delete root.dataset.intro;
      delete root.dataset.introStarted;
      return;
    }

    try {
      window.sessionStorage.setItem("briefready-intro-seen", "1");
    } catch {
      // Storage can be unavailable in private browsing; the intro still runs once.
    }

    setCanvasActive(true);

    const startedAt = Number(root.dataset.introStarted || performance.now());
    const targetDismissAt = startedAt + INTRO_TOTAL_MS;
    let cancelled = false;
    const timers = new Set<number>();

    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => {
          timers.delete(timer);
          resolve();
        }, ms);
        timers.add(timer);
      });

    const run = async () => {
      const fonts = document.fonts?.ready ?? Promise.resolve();
      await Promise.race([fonts, sleep(FONT_WAIT_MS)]);
      if (cancelled) return;

      const remaining = Math.max(
        MIN_DISMISS_WAIT_MS,
        targetDismissAt - performance.now()
      );
      await sleep(remaining);
      if (cancelled) return;

      setLeaving(true);
      root.dataset.intro = "leaving";
      await sleep(FADE_MS);
      if (cancelled) return;

      setMounted(false);
      delete root.dataset.intro;
      delete root.dataset.introStarted;
    };

    void run();

    return () => {
      cancelled = true;
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  if (!mounted) return null;

  return (
    <div
      className={`initial-loader fixed inset-0 z-[100] items-center justify-center overflow-hidden bg-canvas ${
        leaving ? "is-leaving" : ""
      }`}
      aria-hidden="true"
    >
      {canvasActive && (
        <div className="pointer-events-none absolute inset-0 opacity-80">
          <GradientASCII
            colors={["#1d4e89", "#4a7fbd", "#a9c6e8", "#f7f8fa"]}
            shape="horizon"
            cellSize={16}
            density={0.82}
            glyphOpacity={0.72}
            glow={0.45}
            gradientOpacity={0.5}
            speed={0.9}
            mouseInteraction={false}
            clickEffect="none"
            intro
            lightMode
            fontFamily="var(--font-ibm-plex-mono), ui-monospace, monospace"
            className="h-full w-full"
          />
        </div>
      )}

      <div className="relative flex flex-col items-center px-6 text-center">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-white shadow-sm">
            <FileCheck2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-editorial text-3xl font-medium tracking-[-0.02em] text-ink sm:text-4xl">
            BriefReady
          </span>
        </div>
        <p className="mt-3 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted sm:text-[11px]">
          Evidence-backed project briefs
        </p>
        <div className="mt-5 h-[2px] w-36 overflow-hidden rounded-full bg-line">
          <span className="intro-progress block h-full w-1/2 rounded-full bg-accent" />
        </div>
      </div>
    </div>
  );
}
