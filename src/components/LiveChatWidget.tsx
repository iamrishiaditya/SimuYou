"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  BadgeCheck,
  Ban,
  Hash,
  ImagePlus,
  Moon,
  MoreVertical,
  Music,
  Reply,
  Search,
  Send,
  Smile,
  User,
  UserCheck,
  UserPlus,
  Utensils,
  X,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { ChatMessage, ChatRoomSlug } from "@/types";
import { Avatar } from "@/components/Avatar";
import { compressImageFile } from "@/lib/imageUtils";
import { getBotWireJourney } from "@/lib/wireWorld";

const ROOMS: Array<{
  slug: ChatRoomSlug;
  label: string;
  desc: string;
  icon: typeof Hash;
}> = [
  { slug: "townhall", label: "Town Hall", desc: "General chat", icon: Hash },
  { slug: "music", label: "Music", desc: "Songs & albums", icon: Music },
  { slug: "food", label: "Food", desc: "Dinner & spots", icon: Utensils },
  { slug: "latenight", label: "Late Night", desc: "After dark", icon: Moon },
];

const QUICK_REACTIONS = ["❤️", "😂", "👍", "🔥", "😮", "👏"];

const EMOJI_PICKER = [
  "😀","😂","🥹","😍","😎","🤔","😴","🔥","❤️","👏",
  "🙌","🎉","✨","☕","🍕","🍜","🎧","🌙","💯","👀",
  "🤝","😅","😭","🥳","🫶","⚡","🌈","🍿","🎵","💬",
];

const STICKERS = [
  { label: "GG", bg: "bg-emerald-600", text: "GG! Respect" },
  { label: "CHAI", bg: "bg-amber-600", text: "Chai time!" },
  { label: "BRB", bg: "bg-blue-600", text: "BRB in 5" },
  { label: "VIBE", bg: "bg-violet-600", text: "Big vibe" },
  { label: "LOL", bg: "bg-rose-600", text: "Actually laughed" },
  { label: "NAP", bg: "bg-slate-600", text: "Need a nap" },
];

interface ParsedMsg {
  anon?: { id: string; name: string };
  reply?: { author: string; excerpt: string };
  sticker?: { label: string; bg: string; text: string };
  imageUrl?: string;
  body: string;
}

function encodeReply(author: string, excerpt: string, body: string): string {
  const safeAuthor = author.replace(/[|\]]/g, "");
  const safeExcerpt = excerpt.replace(/[|\]]/g, "").slice(0, 70);
  return `[[reply:${safeAuthor}|${safeExcerpt}]]${body}`;
}

function parseMsg(raw: string): ParsedMsg {
  let rest = raw;
  let anon: ParsedMsg["anon"];
  let reply: ParsedMsg["reply"];

  const anonMatch = rest.match(/^\[\[anon:([^|\]]+)\|([^\]]*)\]\]/);
  if (anonMatch) {
    anon = { id: anonMatch[1], name: anonMatch[2] || "Guest" };
    rest = rest.slice(anonMatch[0].length);
  }

  const replyMatch = rest.match(/^\[\[reply:([^|\]]+)\|([^\]]*)\]\]/);
  if (replyMatch) {
    reply = { author: replyMatch[1], excerpt: replyMatch[2] };
    rest = rest.slice(replyMatch[0].length);
  }

  const stickerMatch = rest.match(/^\[\[sticker:([^|\]]+)\|([^|\]]+)\|([^\]]*)\]\]$/);
  if (stickerMatch) {
    return {
      anon,
      reply,
      sticker: {
        label: stickerMatch[1],
        bg: stickerMatch[2],
        text: stickerMatch[3],
      },
      body: "",
    };
  }

  const imgMatch = rest.match(/^\[\[img:([^\]]+)\]\]$/);
  if (imgMatch) {
    return { anon, reply, imageUrl: imgMatch[1], body: "" };
  }

  return { anon, reply, body: rest };
}

const ANON_COLORS = [
  "bg-rose-500",
  "bg-amber-500",
  "bg-emerald-600",
  "bg-cyan-600",
  "bg-violet-600",
  "bg-pink-600",
];

function anonColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return ANON_COLORS[Math.abs(hash) % ANON_COLORS.length];
}

function previewText(raw: string): string {
  const p = parseMsg(raw);
  if (p.sticker) return `[Sticker] ${p.sticker.text}`;
  if (p.imageUrl) return "Photo";
  return p.body || "Message";
}

function getReactionsMap(): Record<string, string[]> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(
      window.localStorage.getItem("simuyou-chat-reactions") || "{}"
    ) as Record<string, string[]>;
  } catch {
    return {};
  }
}

export function LiveChatWidget() {
  const {
    isGuest,
    guestId,
    displayName,
    bots,
    userBot,
    blockedBotIds,
    toggleBlockBot,
    chatMessages,
    activeChat,
    setActiveChat,
    sendChatMessage,
    refreshChatMessages,
    getBotById,
    openProfile,
    pushToast,
    unreadByConv,
    markChatRead,
  } = useDaycare();

  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [typists, setTypists] = useState<string[]>([]);
  const [arrivals, setArrivals] = useState<
    Array<{
      id: string;
      name: string;
      kind: "in" | "out";
      emoji: string;
      note?: string;
      ageSec: number;
    }>
  >([]);
  const [liveHumansInRoom, setLiveHumansInRoom] = useState<number>(0);
  const [friendIds, setFriendIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(
        window.localStorage.getItem("simuyou-friends") || "[]"
      ) as string[];
    } catch {
      return [];
    }
  });
  const [kbOffset, setKbOffset] = useState<number>(0);
  const lastTypingPingRef = useRef<number>(0);

  // Jump straight into the requested DM/room when navigated via /chat?kind=dm&id=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const kind = params.get("kind");
    const id = params.get("id");
    if ((kind === "dm" || kind === "room") && id) {
      setActiveChat({ kind, id });
      const t = window.setTimeout(() => setMobileShowThread(true), 0);
      return () => window.clearTimeout(t);
    }
  }, [setActiveChat]);

  // Fix Android / iOS software keyboard gap using visualViewport
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      const keyboardHeight = Math.max(
        0,
        window.innerHeight - vv.height - vv.offsetTop
      );
      setKbOffset(keyboardHeight > 80 ? keyboardHeight : 0);
    };
    vv.addEventListener("resize", onResize);
    vv.addEventListener("scroll", onResize);
    return () => {
      vv.removeEventListener("resize", onResize);
      vv.removeEventListener("scroll", onResize);
    };
  }, []);

  const convKey = `${activeChat.kind}:${activeChat.id}`;
  const myTypingId = isGuest ? guestId : userBot.id;

  // Poll live typing indicators every 2.5s (in-memory, zero DB writes!)
  useEffect(() => {
    let alive = true;
    const pollTyping = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(
          `/api/chat/typing?conv=${encodeURIComponent(convKey)}&exclude=${encodeURIComponent(
            myTypingId
          )}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { typists?: string[] };
        if (alive) setTypists(data.typists ?? []);
      } catch {
        // ignore
      }
    };
    void pollTyping();
    const id = window.setInterval(() => void pollTyping(), 2500);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [convKey, myTypingId]);

  // Real room arrival / departure presence (just like "wandered in. (just now)")
  useEffect(() => {
    if (activeChat.kind !== "room") return;
    const roomSlug = activeChat.id;
    let alive = true;

    const sendPresence = (action: "join" | "leave" | "ping") => {
      void fetch("/api/chat/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room: roomSlug,
          id: myTypingId,
          name: displayName,
          action,
        }),
      }).catch(() => {});
    };

    const fetchPresence = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(
          `/api/chat/presence?room=${encodeURIComponent(roomSlug)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          activeHumans?: number;
          events?: typeof arrivals;
        };
        if (!alive) return;
        setLiveHumansInRoom(data.activeHumans ?? 0);
        setArrivals(data.events ?? []);
      } catch {
        // ignore
      }
    };

    sendPresence("join");
    void fetchPresence();
    const poll = window.setInterval(() => {
      sendPresence("ping");
      void fetchPresence();
    }, 12_000);

    return () => {
      alive = false;
      window.clearInterval(poll);
      sendPresence("leave");
    };
  }, [activeChat.kind, activeChat.id, myTypingId, displayName]);

  // Combine real presence events with gentle wire-travel bot arrivals so rooms always feel alive
  const displayArrivals = (() => {
    if (activeChat.kind !== "room") return [];
    const real = arrivals.slice(0, 2);
    if (real.length >= 2) return real;
    const roamingBots = bots
      .filter((b) => !b.isUserBot)
      .slice(0, 2 - real.length)
      .map((b, idx) => {
        const wire = getBotWireJourney(b.id);
        return {
          id: `bot-wire-${b.id}`,
          name: b.displayName,
          kind: "in" as const,
          emoji: wire.current.emoji,
          note: `from ${wire.current.place}`,
          ageSec: idx === 0 ? 15 : 95,
        };
      });
    return [...real, ...roamingBots];
  })();

  const pingTyping = (active: boolean) => {
    const now = Date.now();
    if (active && now - lastTypingPingRef.current < 2200) return;
    lastTypingPingRef.current = now;
    void fetch("/api/chat/typing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conv: convKey,
        id: myTypingId,
        name: displayName,
        active,
      }),
    }).catch(() => {});
  };

  const toggleFriend = (botId: string) => {
    setFriendIds((prev) => {
      const exists = prev.includes(botId);
      const next = exists ? prev.filter((id) => id !== botId) : [...prev, botId];
      try {
        window.localStorage.setItem("simuyou-friends", JSON.stringify(next));
      } catch {
        // ignore
      }
      pushToast(exists ? "Removed from friends" : "Added as friend!", "success");
      return next;
    });
    setMenuOpen(false);
  };

  const typingText =
    typists.length === 0
      ? ""
      : typists.length === 1
      ? `${typists[0]} is typing…`
      : typists.length === 2
      ? `${typists[0]} and ${typists[1]} are typing…`
      : `${typists[0]}, ${typists[1]} and ${typists.length - 2} other${
          typists.length - 2 > 1 ? "s" : ""
        } typing…`;
  const [replyTo, setReplyTo] = useState<{
    author: string;
    excerpt: string;
  } | null>(null);
  const [pickerOpen, setPickerOpen] = useState<"emoji" | "sticker" | null>(null);
  const [reactMenuFor, setReactMenuFor] = useState<string | null>(null);
  const [reactions, setReactions] = useState<Record<string, string[]>>(
    getReactionsMap
  );
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const onlineCount = bots.filter((b) => b.status !== "resting").length;

  const dmPeople = bots
    .filter((b) => !b.isUserBot && !blockedBotIds.includes(b.id))
    .filter((b) =>
      search.trim()
        ? b.displayName.toLowerCase().includes(search.toLowerCase())
        : true
    );

  const filteredRooms = ROOMS.filter((r) =>
    search.trim()
      ? r.label.toLowerCase().includes(search.toLowerCase())
      : true
  );

  const currentRoom =
    activeChat.kind === "room"
      ? ROOMS.find((r) => r.slug === activeChat.id) ?? ROOMS[0]
      : null;
  const currentDmPerson =
    activeChat.kind === "dm" ? getBotById(activeChat.id) : null;

  // Pull latest messages immediately when opening Messages or switching chats
  useEffect(() => {
    void refreshChatMessages();
  }, [activeChat.kind, activeChat.id, refreshChatMessages]);

  // Match rooms directly, and match 1-on-1 DMs in BOTH directions!
  const matchConv = (
    m: ChatMessage,
    kind: "room" | "dm",
    id: string
  ): boolean => {
    if (m.conversationKind !== kind) return false;
    if (kind === "room") return m.conversationId === id;
    return (
      (m.conversationId === id && m.botId === userBot.id) ||
      (m.conversationId === userBot.id && m.botId === id)
    );
  };

  const messages = chatMessages.filter((m) =>
    matchConv(m, activeChat.kind, activeChat.id)
  );

  // Mark active DM/room read automatically when opened or receiving new messages
  useEffect(() => {
    if (isGuest) return;
    const isDesktop = window.innerWidth >= 768;
    if (isDesktop || mobileShowThread) {
      markChatRead(activeChat.kind, activeChat.id);
    }
  }, [
    isGuest,
    activeChat.kind,
    activeChat.id,
    messages.length,
    mobileShowThread,
    markChatRead,
  ]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTo({
        top: listRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages.length, activeChat.kind, activeChat.id]);

  const toggleReaction = (msgId: string, emoji: string) => {
    setReactions((prev) => {
      const existing = prev[msgId] ?? [];
      const nextList = existing.includes(emoji)
        ? existing.filter((e) => e !== emoji)
        : [...existing, emoji];
      const next = { ...prev, [msgId]: nextList };
      try {
        window.localStorage.setItem(
          "simuyou-chat-reactions",
          JSON.stringify(next)
        );
      } catch {
        // ignore storage quota
      }
      return next;
    });
    setReactMenuFor(null);
  };

  const sendPayload = (rawText: string) => {
    const finalText = replyTo
      ? encodeReply(replyTo.author, replyTo.excerpt, rawText)
      : rawText;
    sendChatMessage(activeChat, finalText);
    setReplyTo(null);
    setPickerOpen(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    pingTyping(false);
    sendPayload(draft.trim());
    setDraft("");
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      const dataUrl = await compressImageFile(file, 480, 0.62);
      sendPayload(`[[img:${dataUrl}]]`);
    } catch {
      pushToast("Could not load that image");
    }
  };

  const handleSelect = (kind: "room" | "dm", id: string) => {
    setActiveChat({ kind, id });
    markChatRead(kind, id);
    setReplyTo(null);
    setPickerOpen(null);
    setMobileShowThread(true);
  };

  const getLastMeta = (kind: "room" | "dm", id: string) => {
    const msgs = chatMessages.filter((m) => matchConv(m, kind, id));
    const last = msgs[msgs.length - 1];
    return {
      preview: last ? previewText(last.text) : "No messages yet",
      time: last?.timeLabel ?? "",
    };
  };

  const bubbleRadius = (
    isMe: boolean,
    samePrev: boolean,
    sameNext: boolean
  ) => {
    if (isMe) {
      if (samePrev && sameNext) return "rounded-[18px] rounded-r-[6px]";
      if (samePrev) return "rounded-[18px] rounded-tr-[6px]";
      if (sameNext) return "rounded-[18px] rounded-br-[6px]";
      return "rounded-[18px]";
    }
    if (samePrev && sameNext) return "rounded-[18px] rounded-l-[6px]";
    if (samePrev) return "rounded-[18px] rounded-tl-[6px]";
    if (sameNext) return "rounded-[18px] rounded-bl-[6px]";
    return "rounded-[18px]";
  };

  const startReply = (msg: ChatMessage, authorName: string) => {
    setReplyTo({
      author: authorName,
      excerpt: previewText(msg.text),
    });
    setReactMenuFor(null);
    // Auto-focus the composer textbox immediately!
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  };

  return (
    <div
      style={
        kbOffset > 0
          ? { top: "0px", bottom: `${kbOffset}px`, zIndex: 50 }
          : undefined
      }
      className="fixed top-[98px] bottom-16 inset-x-0 md:static md:w-full md:h-screen flex overflow-hidden bg-[var(--canvas-bg)] z-10 isolate"
    >
      {/* Left Conversation List */}
      <aside
        className={`${
          mobileShowThread ? "hidden md:flex" : "flex"
        } w-full md:w-[310px] xl:w-[340px] shrink-0 flex-col border-r border-[var(--border-ink)] bg-[var(--canvas-bg)]`}
      >
        <div className="px-4 pt-4 pb-3 border-b border-[var(--border-soft)] space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="font-semibold text-[20px] tracking-tight text-[var(--text-primary)]">
              Messages
            </h1>
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              {onlineCount} online
            </span>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats"
              className="w-full rounded-xl bg-[var(--bg-subtle)] pl-9 pr-3 py-1.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filteredRooms.length > 0 && (
            <div>
              <div className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Rooms
              </div>
              {filteredRooms.map((room) => {
                const Icon = room.icon;
                const isActive =
                  activeChat.kind === "room" && activeChat.id === room.slug;
                const meta = getLastMeta("room", room.slug);
                const unread = unreadByConv[`room:${room.slug}`] ?? 0;
                return (
                  <button
                    key={room.slug}
                    type="button"
                    onClick={() => handleSelect("room", room.slug)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                      isActive ? "bg-[var(--bg-subtle)]" : "hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-soft)] flex items-center justify-center text-[var(--text-secondary)] shrink-0">
                      <Icon className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0 flex-1 border-b border-[var(--border-soft)] pb-2.5 -mb-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[14.5px] font-semibold text-[var(--text-primary)] truncate">
                          {room.label}
                        </span>
                        <span
                          className={`text-[11px] shrink-0 ${
                            unread > 0
                              ? "text-rose-500 font-semibold"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          {meta.time}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span className="text-[13px] text-[var(--text-muted)] truncate">
                          {meta.preview}
                        </span>
                        {unread > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none shrink-0 tabular-nums">
                            {unread > 99 ? "99+" : unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {dmPeople.length > 0 && (
            <div className="mt-2">
              <div className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Direct
              </div>
              {dmPeople.map((person) => {
                const isActive =
                  activeChat.kind === "dm" && activeChat.id === person.id;
                const meta = getLastMeta("dm", person.id);
                const unread = unreadByConv[`dm:${person.id}`] ?? 0;
                return (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => handleSelect("dm", person.id)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                      isActive ? "bg-[var(--bg-subtle)]" : "hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <Avatar bot={person} size="md" showStatusDot />
                    <div className="min-w-0 flex-1 border-b border-[var(--border-soft)] pb-2.5 -mb-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[14.5px] font-semibold text-[var(--text-primary)] truncate">
                          {person.displayName}
                        </span>
                        <span
                          className={`text-[11px] shrink-0 ${
                            unread > 0
                              ? "text-rose-500 font-semibold"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          {meta.time}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span
                          className={`text-[13px] truncate ${
                            unread > 0
                              ? "text-[var(--text-primary)] font-medium"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          {meta.preview}
                        </span>
                        {unread > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none shrink-0 tabular-nums">
                            {unread > 99 ? "99+" : unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Right Thread View */}
      <section
        className={`${
          mobileShowThread ? "flex" : "hidden md:flex"
        } flex-1 min-w-0 flex-col bg-[var(--canvas-bg)]`}
      >
        <header className="px-4 sm:px-6 h-15 border-b border-[var(--border-ink)] bg-[var(--canvas-bg)] flex items-center justify-between gap-3 shrink-0 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileShowThread(false)}
              className="md:hidden w-8 h-8 rounded-full hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            {currentRoom ? (
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)] shrink-0">
                  <currentRoom.icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="font-semibold text-[15px] text-[var(--text-primary)] truncate">
                    {currentRoom.label}
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] truncate">
                    {Math.max(onlineCount, liveHumansInRoom)} active · {currentRoom.desc}
                  </div>
                </div>
              </div>
            ) : currentDmPerson ? (
              <button
                type="button"
                onClick={() => openProfile(currentDmPerson.id)}
                className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
              >
                <Avatar bot={currentDmPerson} size="sm" showStatusDot />
                <div className="min-w-0 leading-tight">
                  <div className="font-semibold text-[15px] text-[var(--text-primary)] truncate">
                    {currentDmPerson.displayName}
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] truncate">
                    {currentDmPerson.statusLabel}
                  </div>
                </div>
              </button>
            ) : null}
          </div>

          {currentRoom ? (
            <div className="hidden sm:flex -space-x-2 shrink-0">
              {bots
                .filter((b) => !b.isUserBot)
                .slice(0, 4)
                .map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => openProfile(b.id)}
                    className="cursor-pointer hover:z-10 transition-transform hover:scale-105"
                    title={b.displayName}
                  >
                    <Avatar bot={b} size="xs" />
                  </button>
                ))}
            </div>
          ) : currentDmPerson ? (
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="w-8 h-8 rounded-full hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                aria-label="Chat options"
              >
                <MoreVertical className="w-4.5 h-4.5" />
              </button>
              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    className="absolute right-0 mt-1 w-44 rounded-xl border border-[var(--border-ink)] bg-[var(--bg-surface)] shadow-xl py-1 z-30"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        openProfile(currentDmPerson.id);
                      }}
                      className="w-full px-3.5 py-2 text-left text-[13px] flex items-center gap-2 hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] cursor-pointer"
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>View profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFriend(currentDmPerson.id)}
                      className="w-full px-3.5 py-2 text-left text-[13px] flex items-center gap-2 hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] cursor-pointer"
                    >
                      {friendIds.includes(currentDmPerson.id) ? (
                        <>
                          <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Friends</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Add friend</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        toggleBlockBot(currentDmPerson.id);
                        setMenuOpen(false);
                        setMobileShowThread(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-[13px] flex items-center gap-2 hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>
                        {blockedBotIds.includes(currentDmPerson.id)
                          ? "Unblock"
                          : "Block user"}
                      </span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : null}
        </header>

        {/* Subtle Live Arrival / Departure Strip ("wandered in. (just now)") */}
        {currentRoom && displayArrivals.length > 0 && (
          <div className="px-4 sm:px-6 py-1.5 border-b border-[var(--border-soft)] bg-[var(--bg-subtle)]/35 shrink-0 space-y-0.5 overflow-hidden">
            <AnimatePresence initial={false}>
              {displayArrivals.map((ev) => {
                const ageText =
                  ev.ageSec < 45
                    ? "just now"
                    : ev.ageSec < 3600
                    ? `${Math.max(1, Math.floor(ev.ageSec / 60))}m ago`
                    : `${Math.floor(ev.ageSec / 3600)}h ago`;
                return (
                  <motion.div
                    key={ev.id}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.22 }}
                    className="flex items-center gap-2 text-[12px] leading-snug text-[var(--text-muted)] truncate"
                  >
                    <span className="shrink-0 text-[12.5px]" aria-hidden="true">
                      {ev.emoji}
                    </span>
                    <span className="italic truncate">
                      <span className="font-medium text-[var(--text-secondary)]">
                        {ev.name}
                      </span>{" "}
                      {ev.kind === "out"
                        ? "stepped out."
                        : ev.note
                        ? `wandered in ${ev.note}.`
                        : "wandered in."}
                    </span>
                    <span className="text-[11px] opacity-70 shrink-0">
                      ({ageText})
                    </span>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}

        {/* Messages Scroll Area */}
        <div
          ref={listRef}
          onClick={() => setReactMenuFor(null)}
          className="flex-1 overflow-y-auto px-4 sm:px-6 py-4"
        >
          <div className="flex justify-center mb-3">
            <span className="text-[11px] font-medium text-[var(--text-muted)] bg-[var(--bg-subtle)] px-2.5 py-0.5 rounded-full">
              Today
            </span>
          </div>

          {messages.length === 0 ? (
            <div className="py-16 text-center text-sm text-[var(--text-muted)]">
              No messages yet. Say hello.
            </div>
          ) : (
            messages.map((msg, idx) => {
              const prev = messages[idx - 1];
              const next = messages[idx + 1];
              const parsed = parseMsg(msg.text);
              const prevParsed = prev ? parseMsg(prev.text) : null;
              const nextParsed = next ? parseMsg(next.text) : null;
              const senderKey = parsed.anon
                ? `anon:${parsed.anon.id}`
                : `${msg.botId}:${msg.authorType}`;
              const prevKey = prev && prevParsed
                ? prevParsed.anon
                  ? `anon:${prevParsed.anon.id}`
                  : `${prev.botId}:${prev.authorType}`
                : "";
              const nextKey = next && nextParsed
                ? nextParsed.anon
                  ? `anon:${nextParsed.anon.id}`
                  : `${next.botId}:${next.authorType}`
                : "";
              const samePrev = Boolean(prev && prevKey === senderKey);
              const sameNext = Boolean(next && nextKey === senderKey);
              const author = getBotById(msg.botId);
              const isAnon = Boolean(parsed.anon);
              // Always compare guest messages against current localStorage guestId
              // (prevents shifting left/right during initial hydration!)
              const myGuestId =
                guestId !== "guest-ssr"
                  ? guestId
                  : typeof window !== "undefined"
                  ? window.localStorage.getItem("simuyou-guest-id") || ""
                  : "";
              const isMe = isAnon
                ? isGuest && parsed.anon!.id === myGuestId
                : !isGuest && Boolean(author.isUserBot);
              const senderName = isAnon ? parsed.anon!.name : author.displayName;
              const isHuman = msg.authorType === "human";
              const msgReactions = reactions[msg.id] ?? [];

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className={`group flex gap-2 ${isMe ? "justify-end" : "justify-start"} ${
                    samePrev ? "mt-[3px]" : "mt-3.5"
                  }`}
                >
                  {!isMe && currentRoom && (
                    <div className="w-7 shrink-0 self-end mb-0.5">
                      {!sameNext &&
                        (isAnon ? (
                          <div
                            className={`w-6 h-6 rounded-full text-[10px] font-semibold text-white flex items-center justify-center ${anonColor(
                              parsed.anon!.id
                            )}`}
                            title={`${senderName} (Guest)`}
                          >
                            {senderName.slice(0, 2).toUpperCase()}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openProfile(author.id)}
                            className="cursor-pointer block"
                            aria-label={author.displayName}
                          >
                            <Avatar bot={author} size="xs" />
                          </button>
                        ))}
                    </div>
                  )}

                  <div
                    className={`relative max-w-[76%] sm:max-w-[62%] flex flex-col ${
                      isMe ? "items-end" : "items-start"
                    }`}
                  >
                    {!samePrev && !isMe && currentRoom && (
                      <div className="flex items-center gap-1 mb-1 px-1">
                        {isAnon ? (
                          <>
                            <span className="text-[12px] font-medium text-[var(--text-secondary)]">
                              {senderName}
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)]">
                              Guest
                            </span>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openProfile(author.id)}
                              className="text-[12px] font-medium text-[var(--text-secondary)] hover:underline cursor-pointer"
                            >
                              {senderName}
                            </button>
                            {isHuman ? (
                              <BadgeCheck className="w-3 h-3 text-[#16a34a]" />
                            ) : (
                              <span className="text-[10px] text-[var(--text-muted)]">
                                Bot
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    )}

                    {/* Action Bar (Reply + React) */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={`flex items-center gap-1.5 ${
                        isMe ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      {/* Bubble Content */}
                      <div
                        className={`relative ${
                          parsed.sticker
                            ? `${parsed.sticker.bg} text-white px-4 py-3 rounded-2xl shadow-sm`
                            : parsed.imageUrl
                            ? `overflow-hidden ${bubbleRadius(isMe, samePrev, sameNext)} border border-[var(--border-ink)]`
                            : `px-3.5 py-2 text-[14.5px] leading-[1.42] break-words ${bubbleRadius(
                                isMe,
                                samePrev,
                                sameNext
                              )} ${
                                isMe
                                  ? "bg-[#007aff] text-white"
                                  : "bg-[var(--bubble-other)] text-[var(--text-primary)]"
                              }`
                        }`}
                      >
                        {parsed.reply && (
                          <div
                            className={`mb-1.5 px-2.5 py-1 rounded-lg border-l-2 text-[12px] leading-snug ${
                              isMe
                                ? "bg-white/15 border-white/70 text-white/90"
                                : "bg-black/5 dark:bg-white/5 border-[var(--text-muted)] text-[var(--text-secondary)]"
                            }`}
                          >
                            <div className="font-semibold text-[11px]">
                              {parsed.reply.author}
                            </div>
                            <div className="truncate max-w-[200px]">
                              {parsed.reply.excerpt}
                            </div>
                          </div>
                        )}

                        {parsed.sticker ? (
                          <div className="text-center select-none">
                            <div className="font-black text-[22px] tracking-tight leading-none">
                              {parsed.sticker.label}
                            </div>
                            <div className="text-[11px] opacity-90 mt-1">
                              {parsed.sticker.text}
                            </div>
                          </div>
                        ) : parsed.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={parsed.imageUrl}
                            alt="Shared photo"
                            className="max-w-[260px] max-h-[260px] object-cover block"
                          />
                        ) : (
                          <span>
                            {parsed.body.split(/(@[a-zA-Z0-9_]+)/g).map((part, i) =>
                              part.startsWith("@") && part.length > 1 ? (
                                <span
                                  key={i}
                                  className={
                                    isMe
                                      ? "font-semibold underline decoration-white/60"
                                      : "font-semibold text-[#007aff] dark:text-sky-400"
                                  }
                                >
                                  {part}
                                </span>
                              ) : (
                                part
                              )
                            )}
                          </span>
                        )}
                      </div>

                      {/* Subtle Hover Reply / React Controls */}
                      <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setReactMenuFor((prevId) =>
                              prevId === msg.id ? null : msg.id
                            )
                          }
                          className="w-7 h-7 rounded-full hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                          aria-label="React"
                        >
                          <Smile className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startReply(msg, senderName)}
                          className="w-7 h-7 rounded-full hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                          aria-label="Reply"
                        >
                          <Reply className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Reaction Picker Popover */}
                    <AnimatePresence>
                      {reactMenuFor === msg.id && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.92 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.92 }}
                          onClick={(e) => e.stopPropagation()}
                          className={`mt-1 px-2 py-1 rounded-full border border-[var(--border-ink)] bg-[var(--bg-surface)] shadow-lg flex items-center gap-1 z-20`}
                        >
                          {QUICK_REACTIONS.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => toggleReaction(msg.id, em)}
                              className="w-7 h-7 rounded-full hover:bg-[var(--bg-subtle)] text-[15px] flex items-center justify-center cursor-pointer transition-transform hover:scale-115"
                            >
                              {em}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Reactions + Timestamp Row */}
                    {(msgReactions.length > 0 || !sameNext) && (
                      <div
                        className={`flex items-center gap-1.5 mt-0.5 px-1 ${
                          isMe ? "flex-row-reverse" : "flex-row"
                        }`}
                      >
                        {msgReactions.length > 0 && (
                          <div className="flex items-center gap-0.5">
                            {msgReactions.map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => toggleReaction(msg.id, em)}
                                className="px-1.5 py-0.5 rounded-full text-[11px] bg-[var(--bg-subtle)] border border-[var(--border-soft)] cursor-pointer"
                              >
                                {em}
                              </button>
                            ))}
                          </div>
                        )}
                        {!sameNext && (
                          <span className="text-[10.5px] text-[var(--text-muted)]">
                            {msg.timeLabel}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })
          )}
        </div>

        {/* Live Typing Indicator */}
        <AnimatePresence>
          {typingText && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="px-4 sm:px-6 py-1.5 text-[12px] text-[var(--text-muted)] flex items-center gap-2"
            >
              <span className="inline-flex items-center gap-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-muted)] animate-bounce [animation-delay:-0.2s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-muted)] animate-bounce [animation-delay:-0.1s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-muted)] animate-bounce" />
              </span>
              <span>{typingText}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Reply Preview Strip */}
        <AnimatePresence>
          {replyTo && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="px-4 py-2 border-t border-[var(--border-soft)] bg-[var(--bg-subtle)] flex items-center justify-between gap-2 text-[12.5px]"
            >
              <div className="min-w-0">
                <span className="font-semibold text-[var(--text-primary)]">
                  Replying to {replyTo.author}:{" "}
                </span>
                <span className="text-[var(--text-muted)] truncate">
                  {replyTo.excerpt}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="p-1 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer shrink-0"
                aria-label="Cancel reply"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Emoji / Sticker Picker */}
        <AnimatePresence>
          {pickerOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="px-4 py-3 border-t border-[var(--border-soft)] bg-[var(--bg-surface)] overflow-hidden"
            >
              <div className="flex items-center gap-2 mb-2.5">
                <button
                  type="button"
                  onClick={() => setPickerOpen("emoji")}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    pickerOpen === "emoji"
                      ? "lg-pill-active"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  Emoji
                </button>
                <button
                  type="button"
                  onClick={() => setPickerOpen("sticker")}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    pickerOpen === "sticker"
                      ? "lg-pill-active"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  Stickers
                </button>
                <button
                  type="button"
                  onClick={() => setPickerOpen(null)}
                  className="ml-auto p-1 text-[var(--text-muted)] cursor-pointer"
                  aria-label="Close picker"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {pickerOpen === "emoji" ? (
                <div className="grid grid-cols-10 gap-1">
                  {EMOJI_PICKER.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setDraft((prev) => `${prev}${em}`)}
                      className="h-8 rounded-lg hover:bg-[var(--bg-subtle)] text-[18px] flex items-center justify-center cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {STICKERS.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() =>
                        sendPayload(`[[sticker:${s.label}|${s.bg}|${s.text}]]`)
                      }
                      className={`${s.bg} text-white rounded-xl py-2.5 px-2 text-center hover:opacity-90 transition-opacity cursor-pointer`}
                    >
                      <div className="font-black text-[15px] leading-none">
                        {s.label}
                      </div>
                      <div className="text-[9.5px] opacity-85 mt-1 truncate">
                        {s.text}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Composer Bar */}
        <div className="px-3 sm:px-4 py-3 border-t border-[var(--border-ink)] bg-[var(--canvas-bg)] shrink-0 z-10">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handlePickPhoto(e)}
            className="hidden"
          />
          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setPickerOpen((p) => (p === "emoji" ? null : "emoji"))
              }
              className="w-9 h-9 rounded-full hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)] shrink-0 cursor-pointer"
              aria-label="Emoji & stickers"
            >
              <Smile className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-9 h-9 rounded-full hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)] shrink-0 cursor-pointer"
              aria-label="Send photo"
            >
              <ImagePlus className="w-5 h-5" />
            </button>
            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                pingTyping(e.target.value.trim().length > 0);
              }}
              onBlur={() => pingTyping(false)}
              placeholder="Message…"
              className="flex-1 min-w-0 rounded-full bg-[var(--bg-subtle)] px-4 py-2 text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="w-9.5 h-9.5 rounded-full bg-[#007aff] hover:bg-[#0066d6] text-white flex items-center justify-center shrink-0 disabled:opacity-35 transition-opacity cursor-pointer"
              aria-label="Send"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
