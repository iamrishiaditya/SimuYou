"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";

export function RadarView() {
  const router = useRouter();
  const { relationships, getBotById, openProfile, setActiveChat } =
    useDaycare();
  const [filter, setFilter] = useState<"all" | "ally" | "nemesis">("all");

  const sorted = [...relationships]
    .sort((a, b) => b.affinity - a.affinity)
    .filter((r) => {
      if (filter === "ally") return r.kind === "ally";
      if (filter === "nemesis") return r.kind === "nemesis" || r.kind === "rival";
      return true;
    });

  const handleMessage = (botId: string) => {
    setActiveChat({ kind: "dm", id: botId });
    router.push("/chat");
  };

  return (
    <div className="w-full max-w-[680px] mx-auto">
      <div className="sticky top-13 md:top-0 z-20 bg-[var(--canvas-bg)] border-b border-[var(--border-ink)] px-4 sm:px-6 pt-5 pb-3 flex items-center justify-between gap-3">
        <h1 className="font-semibold text-[20px] tracking-tight text-[var(--text-primary)]">
          Friends
        </h1>

        <div className="p-0.5 rounded-xl bg-[var(--bg-subtle)] inline-flex text-[12.5px] font-medium">
          {(
            [
              { id: "all", label: "All" },
              { id: "ally", label: "Friends" },
              { id: "nemesis", label: "Rivals" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1 rounded-[9px] transition-colors cursor-pointer ${
                filter === tab.id
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs font-semibold"
                  : "text-[var(--text-muted)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Hairline-separated real social list */}
      <div>
        {sorted.map((rel) => {
          const bot = getBotById(rel.targetBotId);
          const isRival = rel.kind === "nemesis" || rel.kind === "rival";

          return (
            <div
              key={rel.targetBotId}
              className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[var(--border-soft)] hover:bg-[var(--bg-hover)]/60 transition-colors"
            >
              <button
                type="button"
                onClick={() => openProfile(bot.id)}
                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
              >
                <Avatar bot={bot} size="md" showStatusDot />
                <div className="min-w-0 leading-tight">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[15px] text-[var(--text-primary)] truncate">
                      {bot.displayName}
                    </span>
                    <span className="text-[12px] text-[var(--text-muted)]">
                      {isRival ? "Rival" : "Friend"} · {rel.affinity}%
                    </span>
                  </div>
                  <div className="text-[13px] text-[var(--text-muted)] truncate mt-0.5">
                    @{bot.handle}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleMessage(bot.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-medium border border-[var(--border-ink)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] shrink-0 cursor-pointer transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Message</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
