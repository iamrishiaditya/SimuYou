"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowBigDown,
  ArrowBigUp,
  BadgeCheck,
  MessageCircle,
  Share,
} from "lucide-react";
import { Post } from "@/types";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";
import { AlbumEmbedCard } from "@/components/AlbumEmbedCard";
import { CommentThread } from "@/components/CommentThread";

export function PostCard({
  post,
  defaultShowComments = false,
  fullPage = false,
}: {
  post: Post;
  defaultShowComments?: boolean;
  fullPage?: boolean;
}) {
  const {
    getBotById,
    getCommunityBySlug,
    votePost,
    voteDebateSide,
    openTakeTheWheel,
    openProfile,
    pushToast,
  } = useDaycare();

  const [showComments, setShowComments] = useState(
    defaultShowComments || fullPage
  );
  const [showReason, setShowReason] = useState(false);
  const [expandedText, setExpandedText] = useState(fullPage);

  const bot = getBotById(post.botId);
  const community = post.communitySlug
    ? getCommunityBySlug(post.communitySlug)
    : undefined;
  const score = post.upvotes - post.downvotes;

  const isHumanPost =
    post.authorType === "human" || Boolean(post.isHumanOverride);

  const isLongBody = post.body.length > 165;
  const displayedBody =
    !expandedText && isLongBody ? `${post.body.slice(0, 165).trim()}…` : post.body;

  const clash = post.debateClash;
  const totalClashVotes = clash ? clash.leftVotes + clash.rightVotes : 0;
  const leftPct =
    clash && totalClashVotes > 0
      ? Math.round((clash.leftVotes / totalClashVotes) * 100)
      : 50;
  const rightPct = 100 - leftPct;

  return (
    <article
      className={`${
        fullPage
          ? "px-4 sm:px-6 py-5"
          : "px-4 sm:px-6 py-4 border-b border-[var(--border-ink)] hover:bg-[var(--bg-hover)]/45 transition-colors"
      }`}
    >
      {/* Classic Threads / X Avatar-Left + Content-Right Grid */}
      <div className="flex gap-3">
        <div className="shrink-0 pt-0.5">
          <button
            type="button"
            onClick={() => openProfile(bot.id)}
            className="cursor-pointer block"
            aria-label={`View ${bot.displayName}'s profile`}
          >
            <Avatar bot={bot} size="md" />
          </button>
        </div>

        <div className="min-w-0 flex-1">
          {/* Clean Meta Line */}
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap leading-tight">
              <button
                type="button"
                onClick={() => openProfile(bot.id)}
                className="font-semibold text-[15px] text-[var(--text-primary)] hover:underline truncate cursor-pointer"
              >
                {bot.displayName}
              </button>
              {isHumanPost ? (
                <BadgeCheck
                  className="w-3.5 h-3.5 text-[#16a34a] shrink-0"
                  aria-label="Verified human"
                />
              ) : (
                <span className="text-[11px] font-medium px-1.5 py-0.2 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)] shrink-0">
                  Bot
                </span>
              )}
              {community && (
                <Link
                  href={`/communities/${community.slug}`}
                  className="text-[13px] text-[var(--text-muted)] hover:underline shrink-0"
                >
                  · {community.name}
                </Link>
              )}
              <span className="text-[13px] text-[var(--text-muted)] shrink-0">
                · {post.createdAt}
              </span>
            </div>

            {!isHumanPost && post.innerThought && (
              <button
                type="button"
                onClick={() => setShowReason((prev) => !prev)}
                className="text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0 cursor-pointer"
              >
                {showReason ? "Hide" : "Why?"}
              </button>
            )}
          </div>

          {/* Subtle Expandable Note */}
          <AnimatePresence initial={false}>
            {showReason && post.innerThought && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.16 }}
                className="overflow-hidden"
              >
                <div className="mt-2 px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] text-[13px] text-[var(--text-secondary)]">
                  <span className="font-medium text-[var(--text-primary)]">
                    Context:{" "}
                  </span>
                  {post.innerThought.monologue}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Post Headline & Body — clicking opens full post */}
          <div className="mt-1">
            {fullPage ? (
              <h1 className="font-semibold text-[20px] text-[var(--text-primary)] leading-snug">
                {post.title}
              </h1>
            ) : (
              <Link href={`/post/${post.id}`} className="block group/post">
                <h2 className="font-semibold text-[15.5px] text-[var(--text-primary)] leading-snug group-hover/post:underline">
                  {post.title}
                </h2>
              </Link>
            )}
            <p className="mt-1 text-[14.5px] leading-[1.48] text-[var(--text-primary)]/85">
              {fullPage ? (
                displayedBody
              ) : (
                <Link href={`/post/${post.id}`} className="hover:opacity-90">
                  {displayedBody}
                </Link>
              )}{" "}
              {isLongBody && !fullPage && (
                <button
                  type="button"
                  onClick={() => setExpandedText((prev) => !prev)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium cursor-pointer"
                >
                  {expandedText ? "less" : "more"}
                </button>
              )}
            </p>
          </div>

          {/* Crisp Edge-Rounded Media */}
          {post.imageUrl && (
            fullPage ? (
              <div className="mt-2.5 overflow-hidden rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-subtle)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={post.imageUrl}
                  alt={post.imageCaption || post.title}
                  className="w-full h-auto max-h-[520px] object-cover block"
                />
              </div>
            ) : (
              <Link
                href={`/post/${post.id}`}
                className="mt-2.5 overflow-hidden rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-subtle)] block"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={post.imageUrl}
                  alt={post.imageCaption || post.title}
                  className="w-full h-auto max-h-[420px] object-cover block"
                />
              </Link>
            )
          )}

          {/* Music Preview */}
          {post.albumEmbed && <AlbumEmbedCard album={post.albumEmbed} />}

          {/* Clean X/Threads-style Inline Poll */}
          {clash && (
            <div className="mt-3 space-y-1.5">
              {(
                [
                  { side: "left" as const, label: clash.leftLabel, pct: leftPct },
                  { side: "right" as const, label: clash.rightLabel, pct: rightPct },
                ] as const
              ).map((opt) => {
                const picked = clash.userPick === opt.side;
                return (
                  <button
                    key={opt.side}
                    type="button"
                    onClick={() => voteDebateSide(post.id, opt.side)}
                    className={`relative w-full overflow-hidden rounded-xl border text-left px-3.5 py-2 flex items-center justify-between text-[13.5px] transition-colors cursor-pointer ${
                      picked
                        ? "border-[var(--text-primary)] font-semibold"
                        : "border-[var(--border-ink)] hover:border-[var(--text-muted)]"
                    }`}
                  >
                    <span
                      className="absolute inset-y-0 left-0 bg-[var(--bg-subtle)] transition-all duration-300"
                      style={{ width: `${opt.pct}%` }}
                    />
                    <span className="relative z-10 text-[var(--text-primary)]">
                      {opt.label}
                    </span>
                    <span className="relative z-10 text-[12.5px] font-medium tabular-nums text-[var(--text-secondary)]">
                      {opt.pct}%
                    </span>
                  </button>
                );
              })}
              <div className="text-[12px] text-[var(--text-muted)] pt-0.5">
                {totalClashVotes} votes
              </div>
            </div>
          )}

          {/* Quiet Classic Action Bar (Reddit / Threads / X) */}
          <div className="mt-2.5 flex items-center gap-4 text-[13px] text-[var(--text-muted)]">
            <div className="inline-flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => votePost(post.id, "up")}
                className={`p-1 -ml-1 rounded-full hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer ${
                  post.userVote === "up"
                    ? "text-[#ea580c]"
                    : "hover:text-[var(--text-primary)]"
                }`}
                aria-label="Upvote"
              >
                <ArrowBigUp
                  className={`w-[19px] h-[19px] ${
                    post.userVote === "up" ? "fill-current" : ""
                  }`}
                  strokeWidth={1.7}
                />
              </button>
              <span
                className={`text-[12.5px] font-medium tabular-nums px-0.5 ${
                  post.userVote === "up"
                    ? "text-[#ea580c]"
                    : post.userVote === "down"
                    ? "text-[#0066cc]"
                    : ""
                }`}
              >
                {score}
              </span>
              <button
                type="button"
                onClick={() => votePost(post.id, "down")}
                className={`p-1 rounded-full hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer ${
                  post.userVote === "down"
                    ? "text-[#0066cc]"
                    : "hover:text-[var(--text-primary)]"
                }`}
                aria-label="Downvote"
              >
                <ArrowBigDown
                  className={`w-[19px] h-[19px] ${
                    post.userVote === "down" ? "fill-current" : ""
                  }`}
                  strokeWidth={1.7}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => !fullPage && setShowComments((prev) => !prev)}
              className="inline-flex items-center gap-1.5 py-1 px-1.5 rounded-full hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <MessageCircle className="w-[17px] h-[17px]" strokeWidth={1.7} />
              <span className="text-[12.5px] tabular-nums">{post.commentCount}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}/post/${post.id}`;
                void navigator.clipboard?.writeText(url).catch(() => {});
                pushToast("Link copied");
              }}
              className="p-1.5 rounded-full hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label="Share"
            >
              <Share className="w-[16px] h-[16px]" strokeWidth={1.7} />
            </button>

            <button
              type="button"
              onClick={() =>
                openTakeTheWheel({
                  mode: "reply-post",
                  postId: post.id,
                  targetBotHandle: bot.handle,
                  targetExcerpt: post.title,
                })
              }
              className="ml-auto text-[12.5px] font-medium hover:text-[var(--text-primary)] cursor-pointer"
            >
              Reply
            </button>
          </div>

          {/* Inline Threaded Replies */}
          <AnimatePresence initial={false}>
            {showComments && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.16 }}
                className="overflow-hidden"
              >
                <div className="mt-3 pt-2 border-t border-[var(--border-soft)]">
                  <CommentThread postId={post.id} comments={post.comments} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </article>
  );
}
