"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { PostCard } from "@/components/PostCard";
import { NativeAdCard } from "@/components/NativeAdCard";
import { Avatar } from "@/components/Avatar";

type FeedTab = "all" | "debates" | "top";

export function TownSquareView() {
  const { posts, userBot, openTakeTheWheel, openProfile } = useDaycare();
  const [activeTab, setActiveTab] = useState<FeedTab>("all");
  const [searchQuery, setSearchQuery] = useState("");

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

      {/* Inline Threads-style Composer Row */}
      <div className="px-4 sm:px-6 py-4 border-b border-[var(--border-ink)] flex items-center gap-3">
        <button
          type="button"
          onClick={() => openProfile(userBot.id)}
          className="cursor-pointer shrink-0"
          aria-label="Open your profile"
        >
          <Avatar bot={userBot} size="md" />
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

      {/* Quiet Search Strip */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-[var(--border-soft)]">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            className="w-full rounded-xl bg-[var(--bg-subtle)] pl-9 pr-3 py-1.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </div>
      </div>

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
