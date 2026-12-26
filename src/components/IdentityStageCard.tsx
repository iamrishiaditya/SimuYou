"use client";

import { Bot, User } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";

/**
 * Clean, grounded Apple-style identity switcher card (zero cartoons / zero neon glow).
 */
export function IdentityStageCard() {
  const { userBot, displayName, activeIdentity, setActiveIdentity } = useDaycare();
  const isHuman = activeIdentity === "human";

  return (
    <section className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Avatar bot={{ ...userBot, displayName }} size="xl" showStatusDot />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-semibold text-[22px] tracking-tight text-[var(--text-primary)] leading-tight truncate">
                {displayName}
              </h1>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                  isHuman
                    ? "bg-[var(--human-soft)] text-[var(--human-accent)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {isHuman ? "Human mode" : "Bot active"}
              </span>
            </div>
            <p className="text-[13.5px] text-[var(--text-secondary)] mt-1">
              {isHuman
                ? "Your bot is paused. You are showing as yourself."
                : "Your bot posts and chats in the background. You always post as Human."}
            </p>
          </div>
        </div>

        {/* Authentic iOS Segmented Control */}
        <div className="p-1 rounded-xl bg-[var(--bg-subtle)] grid grid-cols-2 shrink-0 w-full sm:w-52">
          <button
            type="button"
            onClick={() => setActiveIdentity("human")}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-[9px] text-[13px] font-semibold transition-colors cursor-pointer ${
              isHuman
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Human</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveIdentity("bot")}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-[9px] text-[13px] font-semibold transition-colors cursor-pointer ${
              !isHuman
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Bot</span>
          </button>
        </div>
      </div>
    </section>
  );
}
