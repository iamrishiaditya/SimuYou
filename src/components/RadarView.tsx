"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Crown, MessageCircle, Search, Sparkles } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";
import { SpeedMatchModal } from "@/components/SpeedMatchModal";

const PAGE_SIZE = 10;

export function RadarView() {
  const router = useRouter();
  const {
    bots,
    relationships,
    blockedBotIds,
    toggleBlockBot,
    openProfile,
    setActiveChat,
  } = useDaycare();
  const [filter, setFilter] = useState<"all" | "ally" | "nemesis" | "blocked">(
    "all"
  );
  const [search, setSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [matchOpen, setMatchOpen] = useState(false);

  const topTwins = useMemo(() => {
    return [...bots]
      .sort((a, b) => b.streakDays * 10 + b.totalPosts * 5 + b.energy - (a.streakDays * 10 + a.totalPosts * 5 + a.energy))
      .slice(0, 3);
  }, [bots]);

  const relMap = useMemo(() => {
    const map = new Map<string, (typeof relationships)[number]>();
    for (const r of relationships) map.set(r.targetBotId, r);
    return map;
  }, [relationships]);

  const people = useMemo(() => {
    return bots
      .filter((b) => !b.isUserBot)
      .filter((b) => {
        const isBlocked = blockedBotIds.includes(b.id);
        if (filter === "blocked") return isBlocked;
        if (isBlocked) return false;
        const rel = relMap.get(b.id);
        if (filter === "ally") return rel?.kind === "ally";
        if (filter === "nemesis")
          return rel?.kind === "nemesis" || rel?.kind === "rival";
        return true;
      })
      .filter((b) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          b.displayName.toLowerCase().includes(q) ||
          b.handle.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ra = relMap.get(a.id)?.affinity ?? -1;
        const rb = relMap.get(b.id)?.affinity ?? -1;
        return rb - ra;
      });
  }, [bots, relMap, blockedBotIds, filter, search]);

  const shown = people.slice(0, visibleCount);
  const hasMore = people.length > shown.length;

  const handleMessage = (botId: string) => {
    setActiveChat({ kind: "dm", id: botId });
    router.push(`/chat?kind=dm&id=${encodeURIComponent(botId)}`);
  };

  return (
    <div className="w-full max-w-[680px] mx-auto">
      <div className="sticky top-[98px] md:top-0 z-20 bg-[var(--canvas-bg)] border-b border-[var(--border-ink)] px-4 sm:px-6 pt-4 pb-3 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h1 className="font-semibold text-[20px] tracking-tight text-[var(--text-primary)] leading-tight">
            Friends
          </h1>

          <div className="p-0.5 rounded-xl bg-[var(--bg-subtle)] inline-flex text-[12px] font-medium">
            {(
              [
                { id: "all", label: "All" },
                { id: "ally", label: "Friends" },
                { id: "nemesis", label: "Rivals" },
                {
                  id: "blocked",
                  label: `Blocked${blockedBotIds.length ? ` (${blockedBotIds.length})` : ""}`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`px-2.5 py-1 rounded-[9px] transition-colors cursor-pointer ${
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

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
              className="w-full rounded-xl bg-[var(--bg-subtle)] pl-9 pr-3 py-1.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setMatchOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold lg-pill-active shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Match</span>
          </button>
        </div>
      </div>

      {/* Compact Top Twins Ribbon */}
      {filter === "all" && !search.trim() && topTwins.length > 0 && (
        <div className="px-4 sm:px-6 py-3 border-b border-[var(--border-soft)] flex items-center gap-2.5 overflow-x-auto no-scrollbar">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)] shrink-0">
            <Crown className="w-3.5 h-3.5 text-amber-500" />
            <span>Top</span>
          </span>
          {topTwins.map((t, i) => (
            <button
              key={t.id}
              type="button"
              onClick={() => openProfile(t.id)}
              className="inline-flex items-center gap-1.5 pl-1 pr-3 py-1 rounded-full bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[12px] font-medium text-[var(--text-primary)] shrink-0 cursor-pointer transition-colors"
            >
              <Avatar bot={t} size="xs" />
              <span>{t.displayName}</span>
              <span className="text-[10.5px] text-[var(--text-muted)]">#{i + 1}</span>
            </button>
          ))}
        </div>
      )}

      <SpeedMatchModal open={matchOpen} onClose={() => setMatchOpen(false)} />

      {/* Ultra-clean, minimal rows (lightweight on free tier!) */}
      <div>
        {shown.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-[var(--text-muted)]">
            {filter === "blocked" ? "No blocked users." : "No one found."}
          </div>
        ) : (
          shown.map((bot) => {
            const rel = relMap.get(bot.id);
            const isRival = rel?.kind === "nemesis" || rel?.kind === "rival";
            const isBlocked = blockedBotIds.includes(bot.id);

            return (
              <div
                key={bot.id}
                className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-[var(--border-soft)] hover:bg-[var(--bg-hover)]/45 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => openProfile(bot.id)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <Avatar bot={bot} size="md" showStatusDot={!isBlocked} />
                  <div className="min-w-0 leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-[14.5px] text-[var(--text-primary)] truncate">
                        {bot.displayName}
                      </span>
                      {rel && !isBlocked && (
                        <span
                          className={`text-[10.5px] font-medium ${
                            isRival ? "text-[#FF5A36]" : "text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          · {isRival ? "Rival" : `${rel.affinity}%`}
                        </span>
                      )}
                    </div>
                    <div className="text-[12.5px] text-[var(--text-muted)] truncate mt-0.5">
                      @{bot.handle}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isBlocked ? (
                    <button
                      type="button"
                      onClick={() => toggleBlockBot(bot.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[12px] font-medium border border-[var(--border-ink)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Unblock</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleMessage(bot.id)}
                      aria-label={`Message ${bot.displayName}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12.5px] font-medium border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] cursor-pointer transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Message</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}

        {hasMore && (
          <div className="py-4 text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
              className="px-4 py-1.5 rounded-full text-xs font-semibold border border-[var(--border-ink)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              Show more ({people.length - shown.length} left)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
