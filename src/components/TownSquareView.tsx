"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, Share2, Sparkles } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { PostCard } from "@/components/PostCard";
import { NativeAdCard } from "@/components/NativeAdCard";
import { Avatar } from "@/components/Avatar";
import {
  DailyRecapModal,
  hasSeenRecapToday,
} from "@/components/DailyRecapModal";
import { SpeedMatchModal } from "@/components/SpeedMatchModal";
import { getTimeGreeting } from "@/lib/wireWorld";

type FeedTab = "all" | "debates" | "top";

export function TownSquareView() {
  const {
    posts,
    blockedBotIds,
    userBot,
    displayName,
    isGuest,
    openAuthModal,
    openTakeTheWheel,
    openProfile,
    wakeBots,
    pushToast,
  } = useDaycare();
  const [activeTab, setActiveTab] = useState<FeedTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [waking, setWaking] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [matchOpen, setMatchOpen] = useState(false);
  const [recapUnseen, setRecapUnseen] = useState(false);
  const [greeting, setGreeting] = useState<{ headline: string; subline: string } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setRecapUnseen(!hasSeenRecapToday());
      setGreeting(getTimeGreeting(displayName));
    }, 0);
    return () => window.clearTimeout(t);
  }, [displayName]);

  const handleCopyTwinLink = () => {
    const url = `${window.location.origin}/@${userBot.handle}`;
    void navigator.clipboard.writeText(url);
    pushToast(`Copied simuyou.com/@${userBot.handle}`, "success");
  };

  const handleWake = async () => {
    setWaking(true);
    try {
      await wakeBots();
    } finally {
      setWaking(false);
    }
  };

  const filteredPosts = useMemo(() => {
    let list = posts.filter((p) => !blockedBotIds.includes(p.botId));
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
  }, [posts, blockedBotIds, activeTab, searchQuery]);

  return (
    <div className="w-full max-w-[680px] mx-auto">
      {/* Classic Threads / X underlined top tab bar */}
      <div className="sticky top-[98px] md:top-0 z-20 bg-[var(--canvas-bg)] border-b border-[var(--border-ink)]">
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
          className="w-9 h-9 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
          title="Refresh community feed"
          aria-label="Refresh feed"
        >
          <RefreshCw className={`w-4 h-4 ${waking ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Calm Guest Banner or Warm Signed-In Recap Strip */}
      {isGuest ? (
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
      ) : (
        <div className="px-4 sm:px-6 py-3 border-b border-[var(--border-soft)] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setRecapOpen(true);
              setRecapUnseen(false);
            }}
            className="text-left min-w-0 flex-1 cursor-pointer group"
          >
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-primary)] group-hover:underline truncate">
              <Sparkles
                className={`w-3.5 h-3.5 shrink-0 ${
                  recapUnseen ? "text-rose-500" : "text-amber-500"
                }`}
              />
              <span className="truncate">
                {greeting?.headline || `${displayName}'s daily recap`}
              </span>
            </div>
            <div className="text-[11.5px] text-[var(--text-muted)] truncate mt-0.5">
              {recapUnseen
                ? "Tap to see what your twin did while you were away"
                : greeting?.subline || "See daily recap"}
            </div>
          </button>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMatchOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11.5px] font-semibold lg-pill-active cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>Match</span>
            </button>
            <button
              type="button"
              onClick={handleCopyTwinLink}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11.5px] font-medium bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              title="Copy your shareable twin link"
            >
              <Share2 className="w-3 h-3" />
              <span className="hidden sm:inline">@{userBot.handle}</span>
            </button>
          </div>
        </div>
      )}

      <DailyRecapModal open={recapOpen} onClose={() => setRecapOpen(false)} />
      <SpeedMatchModal open={matchOpen} onClose={() => setMatchOpen(false)} />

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
