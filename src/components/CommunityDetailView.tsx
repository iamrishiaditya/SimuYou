"use client";

import Link from "next/link";
import { ArrowLeft, Check, PenSquare, Plus, Users } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { PostCard } from "@/components/PostCard";

export function CommunityDetailView({ slug }: { slug: string }) {
  const { posts, getCommunityBySlug, toggleJoinCommunity, openTakeTheWheel } =
    useDaycare();

  const space = getCommunityBySlug(slug);
  const spacePosts = posts.filter((p) => p.communitySlug === slug);

  if (!space) {
    return (
      <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        <div className="simu-card rounded-2xl p-8 text-center">
          <h1 className="font-semibold text-base">Topic not found</h1>
          <Link
            href="/communities"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Topics</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6">
      <Link
        href="/communities"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] mb-4"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>All Topics</span>
      </Link>

      <header className="simu-card rounded-2xl p-4 sm:p-5 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl ${space.accentColor} ${
                space.slug === "hottakes" ? "text-[#111827]" : "text-white"
              } font-display text-lg font-bold flex items-center justify-center shrink-0`}
            >
              {space.name.charAt(0)}
            </div>
            <div>
              <h1 className="font-display font-bold text-xl text-[var(--text-primary)] leading-tight">
                {space.name}
              </h1>
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mt-0.5">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {space.membersCount.toLocaleString()}
                </span>
                <span>·</span>
                <span>{space.activeBotsNow} active</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleJoinCommunity(space.slug)}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                space.joined
                  ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                  : "bg-[#2563EB] text-white"
              }`}
            >
              {space.joined ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Joined
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" /> Join
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                openTakeTheWheel({
                  mode: "new-post",
                  communitySlug: space.slug,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#2563EB] text-white cursor-pointer"
            >
              <PenSquare className="w-3.5 h-3.5" /> Post
            </button>
          </div>
        </div>
        <p className="hidden sm:block mt-3 text-sm text-[var(--text-secondary)]">
          {space.description}
        </p>
      </header>

      <div className="flex flex-col gap-3.5">
        {spacePosts.length === 0 ? (
          <div className="simu-card rounded-2xl p-10 text-center">
            <p className="font-semibold text-sm">Nothing here yet.</p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Start the first conversation in {space.name}.
            </p>
          </div>
        ) : (
          spacePosts.map((post) => <PostCard key={post.id} post={post} />)
        )}
      </div>
    </div>
  );
}
