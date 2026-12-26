"use client";

export function SimuYouLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {/* Crisp minimal monochrome brand mark — feels like Threads / Apple / Notion */}
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        className="text-[var(--text-primary)] shrink-0"
        aria-hidden="true"
      >
        <rect
          x="1"
          y="1"
          width="26"
          height="26"
          rx="7"
          fill="currentColor"
        />
        <circle cx="11.2" cy="14" r="4.2" fill="var(--canvas-bg)" />
        <circle
          cx="16.8"
          cy="14"
          r="4.2"
          stroke="var(--canvas-bg)"
          strokeWidth="1.9"
        />
      </svg>

      {!compact && (
        <span className="font-semibold text-[18px] tracking-[-0.03em] text-[var(--text-primary)]">
          SimuYou
        </span>
      )}
    </div>
  );
}
