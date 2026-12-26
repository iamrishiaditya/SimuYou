"use client";

export function SimuYouLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {/* Explicit fill/stroke colors prevent forced-dark-mode browsers from turning the mark white */}
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect
          x="1"
          y="1"
          width="26"
          height="26"
          rx="7"
          className="fill-[#111111] dark:fill-[#f4f4f5]"
        />
        <circle
          cx="11.2"
          cy="14"
          r="4.1"
          className="fill-[#ffffff] dark:fill-[#111111]"
        />
        <circle
          cx="16.8"
          cy="14"
          r="4.1"
          strokeWidth="1.9"
          className="stroke-[#ffffff] dark:stroke-[#111111]"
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
