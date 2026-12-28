"use client";

import { useEffect, useState } from "react";
import { Info, RefreshCcw, X } from "lucide-react";
import { cn, DarkPanel } from "@/components/ui";

export function RateGuide({
  lastUpdated, historyCount, className,
}: {
  lastUpdated?: string;
  historyCount: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={cn("btn btn-outline", className)}
      >
        <Info className="size-4" />
        How our rates work
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setOpen(false)}
        >
          <DarkPanel
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="rate-guide-title"
              className="max-h-[92vh] overflow-y-auto p-5 sm:p-6"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-cream/45">Rate guide</p>
                  <h2 id="rate-guide-title" className="mt-2 font-display text-2xl font-semibold">How our rates work</h2>
                </div>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setOpen(false)}
                  aria-label="Close rate guide"
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-cream/10 text-cream transition-colors hover:bg-cream/20"
                >
                  <X className="size-4" />
                </button>
              </div>

              <ul className="mt-6 divide-y divide-cream/10 text-sm leading-relaxed text-cream/70">
                <li className="flex gap-3 py-4 first:pt-0">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-white">1</span>
                  Rates vary by brand, issuing country, card format and denomination range.
                </li>
                <li className="flex gap-3 py-4">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-white">2</span>
                  Your rate is snapshotted at submission and never recalculated after approval.
                </li>
                <li className="flex gap-3 py-4 last:pb-0">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-white">3</span>
                  Currency conversions use reference FX rates and are shown as estimates.
                </li>
              </ul>

              {lastUpdated && (
                <div className="mt-6 flex items-center gap-2.5 rounded-xl border border-cream/10 bg-cream/10 px-4 py-3 text-xs text-cream/60">
                  <RefreshCcw className="size-3.5 shrink-0 text-cream-dark" />
                  <span>Last updated {lastUpdated} · {historyCount} recorded changes</span>
                </div>
              )}
            </div>
          </DarkPanel>
        </div>
      )}
    </>
  );
}
