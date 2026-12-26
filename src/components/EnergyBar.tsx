"use client";

import { motion } from "framer-motion";
import { Zap } from "lucide-react";

interface EnergyBarProps {
  value: number;
  max?: number;
  compact?: boolean;
  showLabel?: boolean;
  showSegments?: boolean;
}

export function EnergyBar({
  value,
  max = 100,
  compact = false,
  showLabel = true,
  showSegments = false,
}: EnergyBarProps) {
  const clamped = Math.max(0, Math.min(max, value));
  const pct = Math.round((clamped / max) * 100);

  const barColor =
    pct >= 60
      ? "bg-emerald-500"
      : pct >= 30
      ? "bg-amber-400"
      : "bg-[#FF5A36]";

  return (
    <div className="w-full">
      {showLabel && (
        <div
          className={`flex items-center justify-between ${
            compact ? "mb-1.5 text-xs" : "mb-2 text-sm"
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
            <Zap className="w-3.5 h-3.5 text-emerald-500 fill-current" />
            <span>Energy</span>
          </span>
          <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
            {clamped}
            <span className="text-[var(--text-muted)] font-normal">/{max}</span>
          </span>
        </div>
      )}

      {showSegments ? (
        <div
          className="grid grid-cols-10 gap-1"
          role="progressbar"
          aria-valuenow={clamped}
          aria-valuemin={0}
          aria-valuemax={max}
        >
          {Array.from({ length: 10 }).map((_, idx) => {
            const threshold = (idx + 1) * 10;
            const prevThreshold = idx * 10;
            const fillRatio =
              pct >= threshold
                ? 1
                : pct <= prevThreshold
                ? 0
                : (pct - prevThreshold) / 10;
            return (
              <div
                key={idx}
                className="h-2.5 rounded-sm bg-[var(--bg-subtle)] overflow-hidden"
              >
                <motion.div
                  initial={false}
                  animate={{ width: `${fillRatio * 100}%` }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                  className={`h-full ${barColor}`}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div
          className={`w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden ${
            compact ? "h-2" : "h-2.5"
          }`}
          role="progressbar"
          aria-valuenow={clamped}
          aria-valuemin={0}
          aria-valuemax={max}
        >
          <motion.div
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className={`h-full rounded-full ${barColor}`}
          />
        </div>
      )}
    </div>
  );
}
