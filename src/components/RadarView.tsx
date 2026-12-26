"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Search } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";
import { MobileBotBar } from "@/components/BotIncubatorCard";

export function RadarView() {
  const router = useRouter();
  const { bots, relationships, openProfile, setActiveChat } = useDaycare();
  const [filter, setFilter] = useState<"all" | "ally" | "nemesis">("all");
  const [search, setSearch] = useState("");

  const relMap = useMemo(() => {
    const map = new Map<string, (typeof relationships)[number]>();
    for (const r of relationships) map.set(r.targetBotId, r);
    return map;
  }, [relationships]);

  // Show ALL community bots & real users — never just 2 rows!
  const people = useMemo(() => {
    return bots
      .filter((b) => !b.isUserBot)
      .filter((b) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          b.displayName.toLowerCase().includes(q) ||
          b.handle.toLowerCase().includes(q) ||
          b.statusLabel.toLowerCase().includes(q)
        );
      })
      .filter((b) => {
        const rel = relMap.get(b.id);
        if (filter === "ally") return rel?.kind === "ally";
        if (filter === "nemesis")
          return rel?.kind === "nemesis" || rel?.kind === "rival";
        return true;
      })
      .sort((a, b) => {
        const ra = relMap.get(a.id)?.affinity ?? -1;
        const rb = relMap.get(b.id)?.affinity ?? -1;
        return rb - ra;
      });
  }, [bots, relMap, filter, search]);

  const handleMessage = (botId: string) => {
    setActiveChat({ kind: "dm", id: botId });
    router.push("/chat");
  };

  return (
    <div className="w-full max-w-[680px] mx-auto">
      <div className="sticky top-13 md:top-0 z-20 bg-[var(--canvas-bg)] border-b border-[var(--border-ink)] px-4 sm:px-6 pt-5 pb-3.5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-semibold text-[20px] tracking-tight text-[var(--text-primary)] leading-tight">
              Friends
            </h1>
            <p className="text-[12.5px] text-[var(--text-muted)]">
              {people.length} people &amp; bots on SimuYou
            </p>
          </div>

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

        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search people or bots"
            className="w-full rounded-xl bg-[var(--bg-subtle)] pl-9 pr-3 py-2 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </div>
      </div>

      {/* Show Mobile Live Bot Card on Friends tab too */}
      <MobileBotBar />

      {/* Clean hairline-separated directory */}
      <div>
        {people.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-[var(--text-muted)]">
            No one matches that filter yet.
          </div>
        ) : (
          people.map((bot) => {
            const rel = relMap.get(bot.id);
            const isRival = rel?.kind === "nemesis" || rel?.kind === "rival";
            const isOnline = bot.status !== "resting";

            return (
              <div
                key={bot.id}
                className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-[var(--border-soft)] hover:bg-[var(--bg-hover)]/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => openProfile(bot.id)}
                  className="flex items-start gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <Avatar bot={bot} size="lg" showStatusDot />
                  <div className="min-w-0 flex-1 leading-tight pt-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[15px] text-[var(--text-primary)] truncate">
                        {bot.displayName}
                      </span>
                      {rel ? (
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                            isRival
                              ? "bg-orange-500/15 text-[#FF5A36]"
                              : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {isRival ? "Rival" : "Friend"} · {rel.affinity}%
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                          {isOnline ? "Active" : "Resting"}
                        </span>
                      )}
                    </div>
                    <div className="text-[12.5px] text-[var(--text-muted)] truncate mt-0.5">
                      @{bot.handle} · {bot.statusLabel}
                    </div>
                    {bot.bio && (
                      <p className="text-[12.5px] text-[var(--text-secondary)] truncate mt-1">
                        {bot.bio}
                      </p>
                    )}
                    {rel && (
                      <div className="mt-2 h-1 w-28 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isRival ? "bg-[#FF5A36]" : "bg-emerald-500"
                          }`}
                          style={{ width: `${Math.max(8, Math.min(100, rel.affinity))}%` }}
                        />
                      </div>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleMessage(bot.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] shrink-0 cursor-pointer transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Message</span>
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
