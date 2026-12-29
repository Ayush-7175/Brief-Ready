"use client";

function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-subtle ${className}`} />;
}

export function AnalysisViewSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9"
    >
      <span className="sr-only">Loading analysis…</span>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div className="space-y-2.5">
          <SkeletonBlock className="h-3 w-40" />
          <SkeletonBlock className="h-9 w-72 max-w-full" />
          <SkeletonBlock className="h-3.5 w-96 max-w-full" />
        </div>
        <div className="flex gap-2">
          <SkeletonBlock className="h-9 w-28" />
          <SkeletonBlock className="h-9 w-36" />
        </div>
      </div>

      <SkeletonBlock className="mb-6 h-12 w-full rounded-xl" />

      <div className="grid gap-5 lg:grid-cols-[minmax(280px,340px)_1fr] lg:items-start">
        <div className="space-y-3">
          <SkeletonBlock className="h-64 w-full rounded-2xl" />
          <SkeletonBlock className="h-4 w-11/12" />
          <SkeletonBlock className="h-4 w-8/12" />
        </div>

        <div className="min-w-0">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="space-y-2">
              <SkeletonBlock className="h-4 w-48" />
              <SkeletonBlock className="h-3 w-64 max-w-full" />
            </div>
            <SkeletonBlock className="h-9 w-44" />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {[0, 1, 2].map((column) => (
              <div
                key={column}
                className="space-y-3 rounded-2xl border border-line bg-paper p-4"
              >
                <div className="flex items-center justify-between">
                  <SkeletonBlock className="h-5 w-28" />
                  <SkeletonBlock className="h-5 w-8 rounded-full" />
                </div>
                {[0, 1, 2].map((card) => (
                  <div
                    key={card}
                    className="space-y-2.5 rounded-xl border border-line bg-canvas/40 p-3.5"
                  >
                    <SkeletonBlock className="h-3.5 w-3/4" />
                    <SkeletonBlock className="h-3 w-full" />
                    <SkeletonBlock className="h-3 w-5/6" />
                    <div className="flex gap-2 pt-1">
                      <SkeletonBlock className="h-5 w-16 rounded-full" />
                      <SkeletonBlock className="h-5 w-20 rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function BriefViewSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9"
    >
      <span className="sr-only">Loading project brief…</span>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div className="space-y-2.5">
          <SkeletonBlock className="h-3 w-44" />
          <SkeletonBlock className="h-9 w-80 max-w-full" />
          <SkeletonBlock className="h-3.5 w-96 max-w-full" />
        </div>
        <div className="flex flex-wrap gap-2">
          <SkeletonBlock className="h-9 w-24" />
          <SkeletonBlock className="h-9 w-32" />
          <SkeletonBlock className="h-9 w-32" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 rounded-2xl border border-line bg-paper p-5 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-line pb-4">
            <SkeletonBlock className="h-7 w-56" />
            <SkeletonBlock className="h-5 w-40 rounded-full" />
          </div>
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-36" />
            <SkeletonBlock className="h-20 w-full rounded-xl" />
          </div>
          {[0, 1, 2].map((group) => (
            <div key={group} className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between">
                <SkeletonBlock className="h-5 w-40 rounded-full" />
                <SkeletonBlock className="h-3 w-12" />
              </div>
              <SkeletonBlock className="h-14 w-full rounded-xl" />
              <SkeletonBlock className="h-14 w-full rounded-xl" />
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-2xl border border-line bg-paper p-5">
          <div className="flex items-start justify-between gap-3 border-b border-line pb-3.5">
            <div className="space-y-2">
              <SkeletonBlock className="h-6 w-32" />
              <SkeletonBlock className="h-3 w-48" />
            </div>
            <SkeletonBlock className="h-5 w-14 rounded-full" />
          </div>
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="space-y-2.5 rounded-xl border border-line bg-canvas/40 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <SkeletonBlock className="h-3 w-24" />
                <SkeletonBlock className="h-4 w-16 rounded" />
              </div>
              <SkeletonBlock className="h-4 w-11/12" />
              <SkeletonBlock className="h-3 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
