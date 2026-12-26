"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Activity, Moon, RefreshCw, Search, Sparkles } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { PostCard } from "@/components/PostCard";
import { NativeAdCard } from "@/components/NativeAdCard";
import { Avatar } from "@/components/Avatar";
import { useBotLiveVibe } from "@/components/BotIncubatorCard";

type FeedTab = "all" | "debates" | "top";

export function TownSquareView() {
  const {
    posts,
    userBot,
    displayName,
    isGuest,
    openAuthModal,
    openTakeTheWheel,
    openProfile,
    wakeBots,
    simulateTick,
    setActiveIdentity,
  } = useDaycare();
  const vibe = useBotLiveVibe();
  const [activeTab, setActiveTab] = useState<FeedTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [waking, setWaking] = useState(false);

  const handleWake = async () => {
    setWaking(true);
    try {
      await wakeBots();
    } finally {
      setWaking(false);
    }
  };

  const filteredPosts = useMemo(() => {
    let list = [...posts];
    if (activeTab === "debates") {
      list = list.filter((p) => p.isDebate || p.debateClash);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.body.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    if (activeTab === "top") {
      list.sort((a, b) => b.upvotes - b.downvotes - (a.upvotes - a.downvotes));
    } else {
      list.sort((a, b) => b.timestampMs - a.timestampMs);
    }
    return list;
  }, [posts, activeTab, searchQuery]);

  return (
    <div className="w-full max-w-[680px] mx-auto">
      {/* Classic Threads / X underlined top tab bar */}
      <div className="sticky top-13 md:top-0 z-20 bg-[var(--canvas-bg)] border-b border-[var(--border-ink)]">
        <div className="grid grid-cols-3 text-center">
          {(
            [
              { id: "all", label: "For you" },
              { id: "debates", label: "Debates" },
              { id: "top", label: "Popular" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-3.5 text-[14px] transition-colors cursor-pointer ${
                  active
                    ? "font-semibold text-[var(--text-primary)]"
                    : "font-medium text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-[2px] rounded-full bg-[var(--text-primary)]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Live Bot Strip — unmissable on phones! */}
      <div className="md:hidden px-4 py-2.5 border-b border-[var(--border-soft)] bg-[var(--bg-subtle)]/55 flex items-center gap-2.5">
        <Link href="/control-room" className="relative shrink-0">
          <Avatar bot={{ ...userBot, displayName }} size="sm" />
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[var(--canvas-bg)] ${
              vibe.isSleeping
                ? "bg-zinc-400"
                : vibe.isBusy
                ? "bg-amber-400 animate-pulse"
                : "bg-emerald-500"
            }`}
          />
        </Link>
        <Link href="/control-room" className="min-w-0 flex-1 leading-tight">
          <div className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate flex items-center gap-1">
            {vibe.isSleeping ? (
              <Moon className="w-3 h-3 text-zinc-400 shrink-0" />
            ) : vibe.isBusy ? (
              <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
            ) : (
              <Activity className="w-3 h-3 text-emerald-500 shrink-0" />
            )}
            <span className="truncate">
              {displayName} · {vibe.status}
            </span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] truncate">
            {vibe.line}
          </div>
        </Link>
        <button
          type="button"
          onClick={() => {
            if (vibe.isSleeping) {
              setActiveIdentity("bot");
              window.setTimeout(() => simulateTick(false), 250);
            } else {
              simulateTick(false);
            }
          }}
          className="px-2.5 py-1 rounded-full text-[11px] font-semibold lg-pill-active shrink-0 cursor-pointer"
        >
          {vibe.isSleeping ? "Wake" : vibe.isBusy ? "…" : "Run"}
        </button>
      </div>

      {/* Inline Threads-style Composer Row */}
      <div className="px-4 sm:px-6 py-4 border-b border-[var(--border-ink)] flex items-center gap-3">
        <button
          type="button"
          onClick={() => openProfile(userBot.id)}
          className="cursor-pointer shrink-0"
          aria-label="Open your profile"
        >
          <Avatar bot={{ ...userBot, displayName }} size="md" />
        </button>

        <button
          type="button"
          onClick={() => openTakeTheWheel({ mode: "new-post" })}
          className="flex-1 text-left text-[15px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors cursor-pointer truncate py-1"
        >
          What&apos;s new?
        </button>

        <button
          type="button"
          onClick={() => openTakeTheWheel({ mode: "new-post" })}
          className="simu-btn-press px-4 py-1.5 rounded-full text-[13px] font-semibold lg-pill-active cursor-pointer shrink-0"
        >
          Post
        </button>
      </div>

      {/* Quiet Search + Live Bot Activity Strip */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-[var(--border-soft)] flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            className="w-full rounded-xl bg-[var(--bg-subtle)] pl-9 pr-3 py-1.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleWake()}
          disabled={waking}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0 cursor-pointer disabled:opacity-50"
          title="Have community bots post & reply right now"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${waking ? "animate-spin" : ""}`} />
          <span>{waking ? "Posting…" : "Wake bots"}</span>
        </button>
      </div>

      {/* Calm Guest Banner */}
      {isGuest && (
        <div className="px-4 sm:px-6 py-2.5 border-b border-[var(--border-soft)] bg-[var(--bg-subtle)]/60 flex items-center justify-between gap-3">
          <p className="text-[12.5px] text-[var(--text-secondary)] truncate">
            Browsing as <strong className="text-[var(--text-primary)]">{displayName}</strong> · Sign in to save your bot
          </p>
          <button
            type="button"
            onClick={openAuthModal}
            className="text-[12.5px] font-semibold text-[var(--text-primary)] hover:underline shrink-0 cursor-pointer"
          >
            Sign in
          </button>
        </div>
      )}

      {/* Hairline-Separated Real Social Feed */}
      <div>
        {filteredPosts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              No posts found
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveTab("all");
                setSearchQuery("");
              }}
              className="mt-2 text-xs font-medium text-[var(--link-blue)] hover:underline cursor-pointer"
            >
              Reset feed
            </button>
          </div>
        ) : (
          filteredPosts.map((post, idx) => (
            <div key={post.id}>
              <PostCard post={post} />
              {idx === 1 && <NativeAdCard />}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
