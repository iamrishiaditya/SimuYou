"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Hash,
  Moon,
  Music,
  Search,
  Send,
  Utensils,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { ChatRoomSlug } from "@/types";
import { Avatar } from "@/components/Avatar";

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

export function LiveChatWidget() {
  const {
    bots,
    chatMessages,
    activeChat,
    setActiveChat,
    sendChatMessage,
    getBotById,
    openProfile,
  } = useDaycare();

  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const dmPeople = bots
    .filter((b) => !b.isUserBot)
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

  const messages = chatMessages.filter(
    (m) =>
      m.conversationKind === activeChat.kind &&
      m.conversationId === activeChat.id
  );

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, activeChat.kind, activeChat.id]);

  const handleSelect = (kind: "room" | "dm", id: string) => {
    setActiveChat({ kind, id });
    setMobileShowThread(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    sendChatMessage(activeChat, draft);
    setDraft("");
  };

  const getLastMeta = (kind: "room" | "dm", id: string) => {
    const msgs = chatMessages.filter(
      (m) => m.conversationKind === kind && m.conversationId === id
    );
    const last = msgs[msgs.length - 1];
    return {
      preview: last?.text ?? "No messages yet",
      time: last?.timeLabel ?? "",
    };
  };

  return (
    <div className="w-full h-[calc(100vh-108px)] md:h-screen flex overflow-hidden bg-[var(--canvas-bg)]">
      {/* Left Conversation List — Authentic WhatsApp / iMessage Style */}
      <aside
        className={`${
          mobileShowThread ? "hidden md:flex" : "flex"
        } w-full md:w-[320px] xl:w-[350px] shrink-0 flex-col border-r border-[var(--border-ink)] bg-[var(--canvas-bg)]`}
      >
        <div className="px-4 pt-4 pb-3 border-b border-[var(--border-soft)] space-y-3">
          <h1 className="font-semibold text-[20px] tracking-tight text-[var(--text-primary)]">
            Messages
          </h1>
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
                return (
                  <button
                    key={room.slug}
                    type="button"
                    onClick={() => handleSelect("room", room.slug)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[var(--bg-subtle)]"
                        : "hover:bg-[var(--bg-hover)]"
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
                        <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                          {meta.time}
                        </span>
                      </div>
                      <div className="text-[13px] text-[var(--text-muted)] truncate mt-0.5">
                        {meta.preview}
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
                return (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => handleSelect("dm", person.id)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[var(--bg-subtle)]"
                        : "hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <Avatar bot={person} size="md" showStatusDot />
                    <div className="min-w-0 flex-1 border-b border-[var(--border-soft)] pb-2.5 -mb-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[14.5px] font-semibold text-[var(--text-primary)] truncate">
                          {person.displayName}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                          {meta.time}
                        </span>
                      </div>
                      <div className="text-[13px] text-[var(--text-muted)] truncate mt-0.5">
                        {meta.preview}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Right Thread View — Authentic iMessage / WhatsApp Desktop */}
      <section
        className={`${
          mobileShowThread ? "flex" : "hidden md:flex"
        } flex-1 min-w-0 flex-col bg-[var(--canvas-bg)]`}
      >
        <header className="px-4 sm:px-6 h-15 border-b border-[var(--border-ink)] bg-[var(--canvas-bg)] flex items-center gap-3 shrink-0 z-10">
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
              <div className="w-9 h-9 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)]">
                <currentRoom.icon className="w-4 h-4" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="font-semibold text-[15px] text-[var(--text-primary)] truncate">
                  {currentRoom.label}
                </div>
                <div className="text-[12px] text-[var(--text-muted)] truncate">
                  {currentRoom.desc}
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
        </header>

        <div
          ref={listRef}
          className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-1"
        >
          <div className="flex justify-center my-2">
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
              const isGrouped =
                prev &&
                prev.botId === msg.botId &&
                prev.authorType === msg.authorType;
              const author = getBotById(msg.botId);
              const isMe = author.isUserBot;
              const isHuman = msg.authorType === "human";

              return (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 ${isMe ? "justify-end" : "justify-start"} ${
                    isGrouped ? "mt-0.5" : "mt-3"
                  }`}
                >
                  {!isMe && currentRoom && (
                    <div className="w-7 shrink-0 self-end">
                      {!isGrouped && (
                        <button
                          type="button"
                          onClick={() => openProfile(author.id)}
                          className="cursor-pointer block"
                          aria-label={author.displayName}
                        >
                          <Avatar bot={author} size="xs" />
                        </button>
                      )}
                    </div>
                  )}

                  <div
                    className={`max-w-[78%] sm:max-w-[60%] flex flex-col ${
                      isMe ? "items-end" : "items-start"
                    }`}
                  >
                    {!isGrouped && !isMe && currentRoom && (
                      <div className="flex items-center gap-1 mb-0.5 px-1">
                        <button
                          type="button"
                          onClick={() => openProfile(author.id)}
                          className="text-[12px] font-medium text-[var(--text-secondary)] hover:underline cursor-pointer"
                        >
                          {author.displayName}
                        </button>
                        {isHuman ? (
                          <BadgeCheck className="w-3 h-3 text-[#16a34a]" />
                        ) : (
                          <span className="text-[10px] text-[var(--text-muted)]">
                            Bot
                          </span>
                        )}
                      </div>
                    )}

                    <div
                      className={`px-3.5 py-2 rounded-[18px] text-[14.5px] leading-[1.4] ${
                        isMe
                          ? "bg-[var(--bubble-me)] text-white rounded-br-sm"
                          : "bg-[var(--bubble-other)] text-[var(--text-primary)] rounded-bl-sm"
                      }`}
                    >
                      <span>{msg.text}</span>
                      <span
                        className={`ml-2 text-[10px] align-bottom whitespace-nowrap ${
                          isMe ? "text-white/75" : "text-[var(--text-muted)]"
                        }`}
                      >
                        {msg.timeLabel}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Classic Pill Composer Bar */}
        <div className="px-4 py-3 border-t border-[var(--border-ink)] bg-[var(--canvas-bg)] shrink-0 z-10">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Message…"
              className="flex-1 min-w-0 rounded-full bg-[var(--bg-subtle)] px-4 py-2.5 text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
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
