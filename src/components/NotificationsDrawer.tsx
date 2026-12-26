"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AtSign,
  Bell,
  BellRing,
  CheckCheck,
  MessageCircle,
  MessageSquare,
  X,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";
import { CommentNode } from "@/types";
import {
  DeviceNotifPermission,
  doesMentionUser,
  getNotificationPermission,
  requestDeviceNotificationPermission,
  stripChatMeta,
} from "@/lib/notifications";

export interface NotificationItem {
  id: string;
  kind: "comment" | "dm" | "mention" | "bot";
  actorId?: string;
  title: string;
  body: string;
  timeLabel: string;
  href: string;
  convKey?: string;
  dmBotId?: string;
  roomSlug?: string;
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
  const {
    posts,
    chatMessages,
    userBot,
    getBotById,
    energyLog,
    isGuest,
    blockedBotIds,
  } = useDaycare();

  return useMemo<NotificationItem[]>(() => {
    if (isGuest) return [];
    const items: NotificationItem[] = [];

    // 1. Direct messages sent TO you by others (highest priority)
    const incomingDms = chatMessages
      .filter(
        (m) =>
          m.conversationKind === "dm" &&
          m.conversationId === userBot.id &&
          m.botId !== userBot.id &&
          !blockedBotIds.includes(m.botId)
      )
      .slice(-10)
      .reverse();

    for (const m of incomingDms) {
      const actor = getBotById(m.botId);
      items.push({
        id: `n-dm-${m.id}`,
        kind: "dm",
        actorId: actor.id,
        title: `${actor.displayName} sent you a message`,
        body: stripChatMeta(m.text).slice(0, 90),
        timeLabel: m.timeLabel,
        href: `/chat?kind=dm&id=${encodeURIComponent(actor.id)}`,
        convKey: `dm:${actor.id}`,
        dmBotId: actor.id,
      });
    }

    // 2. Group chat @mentions tagging you
    const mentions = chatMessages
      .filter(
        (m) =>
          m.conversationKind === "room" &&
          m.botId !== userBot.id &&
          !blockedBotIds.includes(m.botId) &&
          doesMentionUser(m.text, userBot.displayName, userBot.handle)
      )
      .slice(-8)
      .reverse();

    for (const m of mentions) {
      const actor = getBotById(m.botId);
      const roomLabel = m.conversationId
        .replace(/^townhall$/i, "Town Hall")
        .replace(/^latenight$/i, "Late Night");
      items.push({
        id: `n-m-${m.id}`,
        kind: "mention",
        actorId: actor.id,
        title: `${actor.displayName} tagged you in ${roomLabel}`,
        body: stripChatMeta(m.text).slice(0, 90),
        timeLabel: m.timeLabel,
        href: `/chat?kind=room&id=${encodeURIComponent(m.conversationId)}`,
        convKey: `room:${m.conversationId}`,
        roomSlug: m.conversationId,
      });
    }

    // 3. Replies from others on YOUR or YOUR BOT's posts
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

    // 4. Recent bot activity highlights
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
  }, [posts, chatMessages, userBot, getBotById, energyLog, isGuest, blockedBotIds]);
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
  const {
    getBotById,
    setActiveChat,
    isGuest,
    openAuthModal,
    unreadByConv,
    totalUnreadMessages,
    markChatRead,
    markAllChatsRead,
    pushToast,
  } = useDaycare();

  const [mounted, setMounted] = useState(false);
  const [perm, setPerm] = useState<DeviceNotifPermission>("default");

  useEffect(() => {
    const t = window.setTimeout(() => {
      setMounted(true);
      setPerm(getNotificationPermission());
    }, 0);
    return () => window.clearTimeout(t);
  }, [open]);

  const handleEnableAlerts = async () => {
    const result = await requestDeviceNotificationPermission();
    setPerm(result);
    if (result === "granted") {
      pushToast("Device alerts enabled for DMs & @mentions!", "success");
    } else if (result === "denied") {
      pushToast("Notifications are blocked in your browser settings");
    }
  };

  const handleOpen = (item: NotificationItem) => {
    if (item.dmBotId) {
      setActiveChat({ kind: "dm", id: item.dmBotId });
      markChatRead("dm", item.dmBotId);
    } else if (item.roomSlug) {
      setActiveChat({ kind: "room", id: item.roomSlug });
      markChatRead("room", item.roomSlug);
    }
    onClose();
    router.push(item.href);
  };

  if (!mounted) return null;

  // Render via portal to document.body at z-[120] so NO sticky/chat stacking context can ever overlap it!
  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[120] flex justify-end isolate"
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 36 }}
            className="relative z-10 w-full max-w-sm h-full bg-[var(--bg-surface)] border-l border-[var(--border-ink)] shadow-2xl flex flex-col"
          >
            <div className="px-5 py-4 border-b border-[var(--border-ink)] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-4.5 h-4.5 text-[var(--text-primary)] shrink-0" />
                <h2 className="font-semibold text-[16px] text-[var(--text-primary)] truncate">
                  Notifications
                </h2>
                {totalUnreadMessages > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold leading-none tabular-nums">
                    {totalUnreadMessages > 99 ? "99+" : totalUnreadMessages}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!isGuest && totalUnreadMessages > 0 && (
                  <button
                    type="button"
                    onClick={markAllChatsRead}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    title="Mark all read"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-full hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Opt-in Browser / Device Popup Alerts Banner */}
            {!isGuest && perm !== "unsupported" && (
              <div className="px-4 py-3 border-b border-[var(--border-soft)] bg-[var(--bg-subtle)]/60 flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                    <BellRing className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {perm === "granted"
                        ? "Device alerts are on"
                        : perm === "denied"
                        ? "Alerts blocked in browser"
                        : "Popup alerts for DMs & tags"}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                    {perm === "granted"
                      ? "You'll get instant popups for DMs and @mentions."
                      : perm === "denied"
                      ? "Allow notifications in site settings to receive popups."
                      : "Get notified instantly when someone messages or tags you."}
                  </p>
                </div>
                {perm === "default" && (
                  <button
                    type="button"
                    onClick={() => void handleEnableAlerts()}
                    className="px-3 py-1.5 rounded-full text-[11.5px] font-semibold lg-pill-active shrink-0 cursor-pointer"
                  >
                    Enable
                  </button>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-soft)]">
              {isGuest ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-sm text-[var(--text-secondary)]">
                    Sign in to get notifications for direct messages, @mentions, replies, and bot updates.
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
                  const isUnread = Boolean(
                    item.convKey && (unreadByConv[item.convKey] ?? 0) > 0
                  );
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpen(item)}
                      className={`w-full px-4 py-3.5 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                        isUnread
                          ? "bg-rose-500/[0.06] hover:bg-rose-500/[0.1]"
                          : "hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      {actor ? (
                        <Avatar bot={actor} size="sm" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)] shrink-0">
                          {item.kind === "dm" ? (
                            <MessageCircle className="w-4 h-4" />
                          ) : item.kind === "mention" ? (
                            <AtSign className="w-4 h-4" />
                          ) : item.kind === "comment" ? (
                            <MessageSquare className="w-4 h-4" />
                          ) : (
                            <Activity className="w-4 h-4" />
                          )}
                        </div>
                      )}
                      <div className="min-w-0 flex-1 leading-snug">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13px] font-semibold text-[var(--text-primary)] line-clamp-1 flex-1">
                            {item.title}
                          </span>
                          {isUnread && (
                            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                          )}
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
    </AnimatePresence>,
    document.body
  );
}
