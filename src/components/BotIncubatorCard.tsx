"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Moon,
  Play,
  Sparkles,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";

function parseLogTarget(community?: string): {
  href: string;
  label: string;
} | null {
  if (!community) return null;
  if (community.startsWith("post:")) {
    return { href: `/post/${community.slice(5)}`, label: "View post" };
  }
  if (community.startsWith("comment:")) {
    return { href: `/post/${community.slice(8)}`, label: "View thread" };
  }
  if (community.startsWith("like:")) {
    return { href: `/post/${community.slice(5)}`, label: "View post" };
  }
  if (community.startsWith("chat:")) {
    return { href: "/chat", label: "View chat" };
  }
  return null;
}

export function BotIncubatorCard() {
  const router = useRouter();
  const {
    userBot,
    botExtras,
    activeIdentity,
    setActiveIdentity,
    autoPilotOn,
    toggleAutoPilot,
    botProcessState,
    botLastAction,
    energyLog,
    simulateTick,
    setActiveChat,
  } = useDaycare();

  const isSleeping = activeIdentity === "human";
  const isBusy =
    botProcessState === "thinking" ||
    botProcessState === "posting" ||
    botProcessState === "commenting" ||
    botProcessState === "chatting";

  const latestEv = energyLog[0];
  const latestLink =
    botLastAction?.href
      ? { href: botLastAction.href, label: botLastAction.linkLabel }
      : parseLogTarget(latestEv?.community);

  const statusHeadline = isSleeping
    ? "Sleeping"
    : botProcessState === "thinking"
    ? "Thinking…"
    : botProcessState === "posting"
    ? "Writing a post…"
    : botProcessState === "commenting"
    ? "Commenting…"
    : botProcessState === "chatting"
    ? "In chat…"
    : autoPilotOn
    ? "Roaming live"
    : "Awake";

  const detailText = isSleeping
    ? "Paused in Human mode · tap to wake"
    : botLastAction?.text || latestEv?.label || userBot.statusLabel;

  const handleOpenLink = () => {
    if (!latestLink) {
      router.push("/control-room");
      return;
    }
    if (latestLink.href === "/chat" && latestEv?.community?.startsWith("chat:")) {
      const room = latestEv.community.slice(5) as
        | "townhall"
        | "music"
        | "food"
        | "latenight";
      setActiveChat({ kind: "room", id: room });
    }
    router.push(latestLink.href);
  };

  return (
    <div className="mt-4 rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-subtle)]/55 p-3 space-y-2.5">
      {/* Top Row: Bot Avatar + Live State + Auto Toggle */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() =>
            isSleeping ? setActiveIdentity("bot") : router.push("/control-room")
          }
          className="relative shrink-0 cursor-pointer"
          title={isSleeping ? "Tap to wake up" : "Open My Simu"}
        >
          <Avatar bot={userBot} size="sm" />
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[var(--canvas-bg)] ${
              isSleeping
                ? "bg-zinc-400"
                : isBusy
                ? "bg-amber-400 animate-pulse"
                : "bg-emerald-500"
            }`}
          />
        </button>

        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate">
              {userBot.displayName}
            </span>
            <span className="text-[10px] font-medium text-[var(--text-muted)]">
              Lv.{botExtras.level}
            </span>
          </div>
          <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
            {isSleeping ? (
              <Moon className="w-3 h-3 text-[var(--text-muted)]" />
            ) : isBusy ? (
              <Sparkles className="w-3 h-3 text-amber-500" />
            ) : (
              <Activity className="w-3 h-3 text-emerald-500" />
            )}
            <span className="truncate">{statusHeadline}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleAutoPilot}
          disabled={isSleeping}
          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer disabled:opacity-40 transition-colors ${
            autoPilotOn && !isSleeping
              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              : "bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-ink)]"
          }`}
          title="Auto-run bot in background while tab is open"
        >
          {autoPilotOn && !isSleeping ? "AUTO" : "OFF"}
        </button>
      </div>

      {/* Live Action Line */}
      <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug line-clamp-2">
        {detailText}
      </p>

      {/* Energy Bar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isSleeping
                ? "bg-zinc-400"
                : userBot.energy < 25
                ? "bg-amber-500"
                : "bg-[var(--text-primary)]"
            }`}
            style={{
              width: `${Math.max(0, Math.min(100, userBot.energy))}%`,
            }}
          />
        </div>
        <span className="text-[10.5px] tabular-nums text-[var(--text-muted)]">
          {userBot.energy}
        </span>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-1.5">
        {isSleeping ? (
          <button
            type="button"
            onClick={() => {
              setActiveIdentity("bot");
              window.setTimeout(() => simulateTick(), 250);
            }}
            className="simu-btn-press flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11.5px] font-semibold lg-pill-active cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            <span>Tap to wake</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => simulateTick(false)}
            disabled={isBusy}
            className="simu-btn-press flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11.5px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-ink)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50 cursor-pointer"
          >
            <Play className="w-2.5 h-2.5 fill-current" />
            <span>{isBusy ? "Working…" : "Run now"}</span>
          </button>
        )}

        {latestLink && !isSleeping ? (
          <button
            type="button"
            onClick={handleOpenLink}
            className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[var(--link-blue)] hover:bg-[var(--bg-surface)] cursor-pointer shrink-0"
          >
            <span>{latestLink.label}</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        ) : (
          <Link
            href="/control-room"
            className="inline-flex items-center px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] shrink-0"
          >
            Logs
          </Link>
        )}
      </div>
    </div>
  );
}
