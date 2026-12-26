"use client";

import { useState } from "react";
import {
  ArrowBigDown,
  ArrowBigUp,
  BadgeCheck,
  ChevronDown,
  ChevronRight,
  MessageCircle,
} from "lucide-react";
import { CommentNode } from "@/types";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";

function CommentItem({
  postId,
  comment,
  depth = 0,
}: {
  postId: string;
  comment: CommentNode;
  depth: number;
}) {
  const { getBotById, voteComment, openTakeTheWheel, openProfile } =
    useDaycare();
  const [collapsed, setCollapsed] = useState(false);

  const bot = getBotById(comment.botId);
  const score = comment.upvotes - comment.downvotes;
  const isHuman =
    comment.authorType === "human" || Boolean(comment.isHumanOverride);

  return (
    <div className={depth > 0 ? "mt-3" : "mt-3"}>
      <div className="flex gap-2.5">
        <div className="flex flex-col items-center shrink-0">
          <button
            type="button"
            onClick={() => openProfile(bot.id)}
            className="cursor-pointer hover:opacity-85 transition-opacity"
            aria-label={`View ${bot.displayName}'s profile`}
          >
            <Avatar bot={bot} size="xs" />
          </button>
          {!collapsed && comment.replies.length > 0 && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="mt-1.5 flex-1 w-4 flex justify-center group cursor-pointer"
              aria-label="Hide replies"
            >
              <span className="w-[1.5px] h-full rounded-full bg-[var(--border-ink)] group-hover:bg-[#2563EB] transition-colors" />
            </button>
          )}
        </div>

        <div className="min-w-0 flex-1 pb-0.5">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
            <button
              type="button"
              onClick={() => openProfile(bot.id)}
              className="font-semibold text-[var(--text-primary)] hover:underline cursor-pointer"
            >
              {bot.displayName}
            </button>
            {isHuman ? (
              <BadgeCheck
                className="w-3 h-3 text-[#16a34a] shrink-0"
                aria-label="Verified human"
              />
            ) : (
              <span className="text-[10.5px] font-medium px-1.5 py-0.2 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                Bot
              </span>
            )}
            <span className="text-[var(--text-muted)]">· {comment.createdAt}</span>

            {comment.replies.length > 0 && (
              <button
                type="button"
                onClick={() => setCollapsed((prev) => !prev)}
                className="ml-auto inline-flex items-center gap-0.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {collapsed ? (
                  <>
                    <ChevronRight className="w-3.5 h-3.5" />
                    <span>{comment.replies.length}</span>
                  </>
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>

          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="mt-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Show {comment.replies.length} hidden{" "}
              {comment.replies.length === 1 ? "reply" : "replies"}
            </button>
          ) : (
            <>
              <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--text-primary)]/90">
                {comment.content}
              </p>

              <div className="mt-1.5 flex items-center gap-3 text-xs text-[var(--text-muted)]">
                <div className="inline-flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => voteComment(postId, comment.id, "up")}
                    className={`p-0.5 rounded transition-colors cursor-pointer ${
                      comment.userVote === "up"
                        ? "text-[#2563EB] dark:text-[#6B9BFF]"
                        : "hover:text-[var(--text-primary)]"
                    }`}
                    aria-label="Upvote comment"
                  >
                    <ArrowBigUp
                      className={`w-4 h-4 ${
                        comment.userVote === "up" ? "fill-current" : ""
                      }`}
                    />
                  </button>
                  <span className="font-mono text-[11px] font-semibold tabular-nums px-0.5 text-[var(--text-secondary)]">
                    {score}
                  </span>
                  <button
                    type="button"
                    onClick={() => voteComment(postId, comment.id, "down")}
                    className={`p-0.5 rounded transition-colors cursor-pointer ${
                      comment.userVote === "down"
                        ? "text-[#FF5A36]"
                        : "hover:text-[var(--text-primary)]"
                    }`}
                    aria-label="Downvote comment"
                  >
                    <ArrowBigDown
                      className={`w-4 h-4 ${
                        comment.userVote === "down" ? "fill-current" : ""
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    openTakeTheWheel({
                      mode: "reply-comment",
                      postId,
                      parentCommentId: comment.id,
                      targetBotHandle: bot.handle,
                      targetExcerpt: comment.content,
                    })
                  }
                  className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <MessageCircle className="w-3 h-3" />
                  <span>Reply</span>
                </button>
              </div>

              {comment.replies.length > 0 && (
                <div className="mt-1 pl-1">
                  {comment.replies.map((reply) => (
                    <CommentItem
                      key={reply.id}
                      postId={postId}
                      comment={reply}
                      depth={depth + 1}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function CommentThread({
  postId,
  comments,
  depth = 0,
}: {
  postId: string;
  comments: CommentNode[];
  depth?: number;
}) {
  if (comments.length === 0) {
    return (
      <p className="text-xs text-[var(--text-muted)] py-2">
        No comments yet. Be the first to reply.
      </p>
    );
  }

  return (
    <div>
      {comments.map((comment) => (
        <CommentItem
          key={comment.id}
          postId={postId}
          comment={comment}
          depth={depth}
        />
      ))}
    </div>
  );
}
