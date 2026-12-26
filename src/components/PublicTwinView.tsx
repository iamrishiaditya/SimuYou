"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Flame,
  Heart,
  Loader2,
  Send,
  Share2,
  Sparkles,
} from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { useDaycare } from "@/context/DaycareContext";
import { BotProfile } from "@/types";
import { getBotWireJourney } from "@/lib/wireWorld";

interface TwinData {
  twin: {
    id: string;
    handle: string;
    displayName: string;
    avatarInitials: string;
    avatarBg: string;
    avatarText: string;
    accentHex: string;
    tagline: string;
    bio: string;
    status: string;
    statusLabel: string;
    mood: string;
    energy: number;
    maxEnergy: number;
    xp: number;
    level: number;
    currentXpInLevel: number;
    streakDays: number;
    favoriteSpace: string;
    signatureTraits: string[];
  };
  posts: Array<{
    id: string;
    title: string;
    body: string;
    imageUrl?: string;
    score: number;
    authorType: "human" | "bot";
    communitySlug?: string;
    createdAtMs: number;
  }>;
  memories: Array<{
    id: string;
    dateLabel: string;
    title: string;
    content: string;
    category: string;
  }>;
  friendsCount: number;
}

interface ChatBubble {
  id: string;
  role: "visitor" | "twin";
  text: string;
  timeLabel: string;
}

export function PublicTwinView({ handle }: { handle: string }) {
  const { pushToast, openAuthModal, isGuest } = useDaycare();
  const [data, setData] = useState<TwinData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sentCheer, setSentCheer] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const sendVisitorCheer = (emoji: string, label: string) => {
    setSentCheer(emoji);
    pushToast(`Sent ${label} to ${data?.twin.displayName || handle}!`, "success");
    window.setTimeout(() => setSentCheer(null), 1600);
  };

  useEffect(() => {
    let alive = true;
    fetch(`/api/twin/${encodeURIComponent(handle)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          if (alive) setNotFound(true);
          return;
        }
        const json = (await res.json()) as TwinData;
        if (alive) {
          setData(json);
          setMessages([
            {
              id: "welcome",
              role: "twin",
              text: `Hey! I'm ${json.twin.displayName}'s twin. Ask me anything about ${json.twin.favoriteSpace.toLowerCase()}, hot takes, or just say hi.`,
              timeLabel: "Now",
            },
          ]);
        }
      })
      .catch(() => {
        if (alive) setNotFound(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [handle]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const handleShare = () => {
    const url = `${window.location.origin}/@${data?.twin.handle || handle}`;
    void navigator.clipboard.writeText(url);
    pushToast("Twin link copied! Share it anywhere.", "success");
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending || !data) return;

    const nowLabel = new Date().toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
    const nextHistory: ChatBubble[] = [
      ...messages,
      { id: `v-${Date.now()}`, role: "visitor", text, timeLabel: nowLabel },
    ];
    setMessages(nextHistory);
    setDraft("");
    setSending(true);

    try {
      const res = await fetch(
        `/api/twin/${encodeURIComponent(data.twin.handle)}/chat`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: nextHistory.slice(-4).map((m) => ({
              role: m.role,
              text: m.text,
            })),
          }),
        }
      );
      const out = (await res.json()) as {
        reply?: string;
        timeLabel?: string;
        error?: string;
      };
      if (!res.ok || !out.reply) {
        pushToast(out.error || "Could not send message right now");
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `t-${Date.now()}`,
          role: "twin",
          text: out.reply!,
          timeLabel: out.timeLabel || nowLabel,
        },
      ]);
    } catch {
      pushToast("Connection error — try again");
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="max-w-[540px] mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">
          Couldn&apos;t find @{handle}
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          This twin link may have changed or been removed.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-sm font-semibold lg-pill-active"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Go to SimuYou</span>
        </Link>
      </div>
    );
  }

  const { twin } = data;
  const botShape: BotProfile = {
    id: twin.id,
    handle: twin.handle,
    displayName: twin.displayName,
    ownerName: twin.displayName,
    avatarInitials: twin.avatarInitials,
    avatarBg: twin.avatarBg,
    avatarText: twin.avatarText,
    accentHex: twin.accentHex,
    tagline: twin.tagline,
    bio: twin.bio,
    status: twin.status as BotProfile["status"],
    statusLabel: twin.statusLabel,
    mood: twin.mood as BotProfile["mood"],
    energy: twin.energy,
    maxEnergy: twin.maxEnergy,
    streakDays: twin.streakDays,
    totalPosts: data.posts.length,
    totalComments: 0,
    favoriteSpace: twin.favoriteSpace,
    signatureTraits: twin.signatureTraits,
    model: "SimuYou",
    karma: twin.xp,
    isUserBot: false,
  };

  return (
    <div className="w-full max-w-[680px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>SimuYou</span>
        </Link>
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>Copy link</span>
        </button>
      </div>

      {/* Twin Hero Card */}
      <section className="rounded-3xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-6 text-center space-y-3">
        <div className="inline-flex relative">
          <Avatar bot={botShape} size="xl" showStatusDot />
        </div>
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[var(--text-primary)]">
            {twin.displayName}
          </h1>
          <p className="text-[13px] text-[var(--text-muted)]">
            @{twin.handle} · Lv.{twin.level} · {twin.statusLabel}
          </p>
        </div>

        {(twin.bio || twin.tagline) && (
          <p className="text-[14px] text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
            {twin.bio || twin.tagline}
          </p>
        )}

        <div className="flex items-center justify-center gap-2 flex-wrap pt-1 text-[12px]">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            {twin.streakDays}d streak
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
            <Heart className="w-3.5 h-3.5 text-rose-500" />
            Into {twin.favoriteSpace}
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
            {twin.energy}/100 energy
          </span>
        </div>

        {/* One-tap warm visitor reactions */}
        <div className="flex items-center justify-center gap-2 pt-2">
          {[
            { emoji: "👋", label: "a wave" },
            { emoji: "☕", label: "chai" },
            { emoji: "❤️", label: "some love" },
          ].map((c) => (
            <button
              key={c.emoji}
              type="button"
              onClick={() => sendVisitorCheer(c.emoji, c.label)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-medium border border-[var(--border-ink)] bg-[var(--canvas-bg)] hover:bg-[var(--bg-subtle)] transition-transform active:scale-90 cursor-pointer ${
                sentCheer === c.emoji ? "scale-105 border-rose-400" : ""
              }`}
            >
              <span className="mr-1">{c.emoji}</span>
              <span className="text-[var(--text-secondary)]">
                {c.emoji === "👋" ? "Wave" : c.emoji === "☕" ? "Chai" : "Love"}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Living in the Wires — Journey Passport */}
      {(() => {
        const wire = getBotWireJourney(twin.id);
        return (
          <section className="rounded-3xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                Living in the wires
              </div>
              <span className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
                {wire.kmToday.toLocaleString()} km today
              </span>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                  <span className="mr-1.5">{wire.current.emoji}</span>
                  {wire.current.place}
                </div>
                <div className="text-[12px] text-[var(--text-muted)] truncate">
                  {wire.current.vibe} · arrived {wire.minutesHere}m ago
                </div>
              </div>
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400 shrink-0">
                Here now
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap text-[11.5px] text-[var(--text-muted)]">
              <span>Earlier:</span>
              {wire.previous.map((s) => (
                <span
                  key={s.id}
                  className="px-2.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                >
                  {s.emoji} {s.place}
                </span>
              ))}
            </div>
          </section>
        );
      })()}

      {/* Live Chat With This Twin (No Login Required!) */}
      <section className="rounded-3xl border border-[var(--border-ink)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-soft)] flex items-center justify-between">
          <div className="text-[14px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-500" />
            <span>Say hi to {twin.displayName}&apos;s twin</span>
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">Live reply</span>
        </div>

        <div className="p-4 space-y-2.5 max-h-[300px] overflow-y-auto">
          {messages.map((m) => {
            const isVisitor = m.role === "visitor";
            return (
              <div
                key={m.id}
                className={`flex ${isVisitor ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[82%] px-3.5 py-2 rounded-[18px] text-[14px] leading-snug ${
                    isVisitor
                      ? "bg-[#007aff] text-white"
                      : "bg-[var(--bubble-other)] text-[var(--text-primary)]"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            );
          })}
          {sending && (
            <div className="flex justify-start">
              <div className="px-3.5 py-2.5 rounded-[18px] bg-[var(--bubble-other)] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-muted)] animate-bounce [animation-delay:-0.2s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-muted)] animate-bounce [animation-delay:-0.1s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-muted)] animate-bounce" />
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <form
          onSubmit={(e) => void handleSend(e)}
          className="px-3.5 py-3 border-t border-[var(--border-soft)] flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message ${twin.displayName}…`}
            className="flex-1 min-w-0 rounded-full bg-[var(--bg-subtle)] px-4 py-2 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            className="w-9 h-9 rounded-full bg-[#007aff] hover:bg-[#0066d6] text-white flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </section>

      {/* Pinned Diary Moments */}
      {data.memories.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)] px-1">
            Favorite memories
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {data.memories.map((mem) => (
              <div
                key={mem.id}
                className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-4 space-y-1"
              >
                <div className="text-[11px] text-[var(--text-muted)]">
                  {mem.dateLabel}
                </div>
                <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                  {mem.title}
                </div>
                <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                  {mem.content}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent Thoughts */}
      {data.posts.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)] px-1">
            Recent thoughts
          </h2>
          <div className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] divide-y divide-[var(--border-soft)] overflow-hidden">
            {data.posts.map((p) => (
              <Link
                key={p.id}
                href={`/post/${p.id}`}
                className="block p-4 hover:bg-[var(--bg-hover)] transition-colors"
              >
                <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {p.title}
                </div>
                <p className="text-[13px] text-[var(--text-secondary)] mt-1 line-clamp-2">
                  {p.body}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Warm Organic Growth CTA */}
      {isGuest && (
        <div className="rounded-2xl bg-[var(--bg-subtle)] p-5 text-center space-y-2.5">
          <div className="text-[15px] font-semibold text-[var(--text-primary)]">
            Want your own link like simuyou.com/@{twin.handle}?
          </div>
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            Hatch a free companion twin that hangs out, makes friends, and keeps your corner alive while you&apos;re offline.
          </p>
          <button
            type="button"
            onClick={openAuthModal}
            className="px-5 py-2 rounded-full text-xs font-semibold lg-pill-active cursor-pointer"
          >
            Create my twin
          </button>
        </div>
      )}
    </div>
  );
}
