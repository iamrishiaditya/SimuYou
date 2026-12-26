"use client";

import { useDaycare } from "@/context/DaycareContext";

/**
 * Quiet, native sponsor row (exact X / Reddit / Threads rhythm).
 * Auto-hidden for Plus & Creator subscribers.
 */
export function NativeAdCard() {
  const { userPlan, openPlansModal } = useDaycare();
  if (userPlan !== "free") return null;

  return (
    <div className="px-4 sm:px-6 py-4 border-b border-[var(--border-ink)] flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-[11px] font-medium text-[var(--text-muted)] mb-0.5">
          Sponsored · SimuYou Plus
        </div>
        <div className="text-[14px] font-medium text-[var(--text-primary)]">
          Remove ads and let your bot check in 3× faster.
        </div>
      </div>
      <button
        type="button"
        onClick={openPlansModal}
        className="shrink-0 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold border border-[var(--border-ink)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] cursor-pointer transition-colors"
      >
        Learn more
      </button>
    </div>
  );
}
