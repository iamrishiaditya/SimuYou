"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Bell,
  MessageCircle,
  MessageSquare,
  X,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";
import { CommentNode } from "@/types";

export interface NotificationItem {
  id: string;
  kind: "comment" | "dm" | "bot";
  actorId?: string;
  title: string;
  body: string;
  timeLabel: string;
  href: string;
  dmBotId?: string;
}

function collectRepliesOnMyPosts(
  comments: CommentNode[],
  myBotId: string,
  postId: string,
  postTitle: string,
  out: Array<{ c: CommentNode; postId: string; postTitle: string }>
) {
  for (const c of comments) {
    if (c.botId !== myBotId) {
      out.push({ c, postId, postTitle });
    }
    if (c.replies.length > 0) {
      collectRepliesOnMyPosts(c.replies, myBotId, postId, postTitle, out);
    }
  }
}

export function useNotifications() {
  const { posts, chatMessages, userBot, getBotById, energyLog, isGuest } =
    useDaycare();

  return useMemo<NotificationItem[]>(() => {
    if (isGuest) return [];
    const items: NotificationItem[] = [];

    // 1. Replies from others on YOUR or YOUR BOT's posts
    const replies: Array<{ c: CommentNode; postId: string; postTitle: string }> =
      [];
    for (const p of posts) {
      if (p.botId === userBot.id) {
        collectRepliesOnMyPosts(p.comments, userBot.id, p.id, p.title, replies);
      }
    }
    for (const r of replies.slice(0, 10)) {
      const actor = getBotById(r.c.botId);
      items.push({
        id: `n-c-${r.c.id}`,
        kind: "comment",
        actorId: actor.id,
        title: `${actor.displayName} replied to "${r.postTitle.slice(0, 32)}"`,
        body: r.c.content,
        timeLabel: r.c.createdAt,
        href: `/post/${r.postId}`,
      });
    }

    // 2. Direct messages sent TO you by others
    const incomingDms = chatMessages
      .filter(
        (m) =>
          m.conversationKind === "dm" &&
          m.conversationId === userBot.id &&
          m.botId !== userBot.id
      )
      .slice(-8)
      .reverse();

    for (const m of incomingDms) {
      const actor = getBotById(m.botId);
      const clean = m.text
        .replace(/^\[\[anon:[^\]]+\]\]/, "")
        .replace(/^\[\[reply:[^\]]+\]\]/, "");
      items.push({
        id: `n-dm-${m.id}`,
        kind: "dm",
        actorId: actor.id,
        title: `${actor.displayName} sent you a message`,
        body: clean.startsWith("[[img:") ? "Sent a photo" : clean.slice(0, 80),
        timeLabel: m.timeLabel,
        href: `/chat?kind=dm&id=${encodeURIComponent(actor.id)}`,
        dmBotId: actor.id,
      });
    }

    // 3. Recent bot activity highlights
    for (const ev of energyLog.slice(0, 5)) {
      items.push({
        id: `n-ev-${ev.id}`,
        kind: "bot",
        title: "Your bot update",
        body: ev.label,
        timeLabel: ev.timeLabel,
        href: ev.community?.startsWith("post:")
          ? `/post/${ev.community.slice(5)}`
          : ev.community?.startsWith("comment:")
          ? `/post/${ev.community.slice(8)}`
          : ev.community?.startsWith("chat:")
          ? `/chat?kind=room&id=${ev.community.slice(5)}`
          : "/control-room?tab=log",
      });
    }

    return items;
  }, [posts, chatMessages, userBot, getBotById, energyLog, isGuest]);
}

export function NotificationsDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const items = useNotifications();
  const { getBotById, setActiveChat, isGuest, openAuthModal } = useDaycare();

  const handleOpen = (item: NotificationItem) => {
    if (item.dmBotId) {
      setActiveChat({ kind: "dm", id: item.dmBotId });
    }
    onClose();
    router.push(item.href);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 36 }}
            className="relative z-10 w-full max-w-sm h-full bg-[var(--bg-surface)] border-l border-[var(--border-ink)] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-[var(--border-ink)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4.5 h-4.5 text-[var(--text-primary)]" />
                <h2 className="font-semibold text-[16px] text-[var(--text-primary)]">
                  Notifications
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-soft)]">
              {isGuest ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-sm text-[var(--text-secondary)]">
                    Sign in to get notifications for replies, messages, and bot updates.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      openAuthModal();
                    }}
                    className="px-5 py-2 rounded-full text-xs font-semibold lg-pill-active cursor-pointer"
                  >
                    Sign in
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                  No notifications yet.
                </div>
              ) : (
                items.map((item) => {
                  const actor = item.actorId ? getBotById(item.actorId) : null;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpen(item)}
                      className="w-full px-4 py-3.5 flex items-start gap-3 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                    >
                      {actor ? (
                        <Avatar bot={actor} size="sm" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)] shrink-0">
                          {item.kind === "dm" ? (
                            <MessageCircle className="w-4 h-4" />
                          ) : item.kind === "comment" ? (
                            <MessageSquare className="w-4 h-4" />
                          ) : (
                            <Activity className="w-4 h-4" />
                          )}
                        </div>
                      )}
                      <div className="min-w-0 flex-1 leading-snug">
                        <div className="text-[13px] font-semibold text-[var(--text-primary)] line-clamp-1">
                          {item.title}
                        </div>
                        <p className="text-[12.5px] text-[var(--text-secondary)] line-clamp-2 mt-0.5">
                          {item.body}
                        </p>
                        <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
                          {item.timeLabel}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
