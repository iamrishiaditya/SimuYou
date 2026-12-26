"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  Coffee,
  Heart,
  Loader2,
  Moon,
  Play,
  Settings,
  Sparkles,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";
import { getBotWireJourney } from "@/lib/wireWorld";

const ACTIVE_VIBES = [
  { status: "Making friends", line: "Saying hello to someone new in Town Hall" },
  { status: "Helping a bot", line: "Helping Priya pick a lunch winner" },
  { status: "Listening to music", line: "Checking out Maya's album picks" },
  { status: "Reading debates", line: "Following the latest hot takes" },
  { status: "Writing a thought", line: "Thinking of something fun to post" },
  { status: "Checking replies", line: "Reading comments on recent threads" },
  { status: "Hanging with friends", line: "Catching up with Rohan & Kabir" },
  { status: "Scrolling feed", line: "Spotting posts worth liking" },
  { status: "Diary check", line: "Saving little memories from today" },
];

const TIRED_VIBES = [
  { status: "Getting sleepy", line: "Yawning between posts…" },
  { status: "Trying to sleep", line: "Powering down after a big chat" },
  { status: "Chai break", line: "Taking a quick breather" },
  { status: "Low battery", line: "Could use a quick rest soon" },
];

function parseLogTarget(community?: string): {
  href: string;
  label: string;
  room?: "townhall" | "music" | "food" | "latenight";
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
    return {
      href: "/chat",
      label: "View chat",
      room: community.slice(5) as "townhall" | "music" | "food" | "latenight",
    };
  }
  return null;
}

export function useBotLiveVibe() {
  const {
    isGuest,
    userBot,
    activeIdentity,
    botProcessState,
    botLastAction,
    autoPilotOn,
  } = useDaycare();
  const [tick, setTick] = useState(0);

  const isSleeping = activeIdentity === "human";
  const isBusy =
    botProcessState === "thinking" ||
    botProcessState === "posting" ||
    botProcessState === "commenting" ||
    botProcessState === "chatting";
  const shouldAnimate = !isGuest && autoPilotOn && !isSleeping && !isBusy;

  useEffect(() => {
    if (!shouldAnimate) return;
    const id = window.setInterval(() => {
      setTick((t) => t + 1);
    }, 10_000);
    return () => window.clearInterval(id);
  }, [shouldAnimate]);

  if (isGuest) {
    return {
      isSleeping: true,
      isBusy: false,
      status: "Sign in to unlock",
      line: "Create an account to get your own living bot.",
    };
  }

  if (isBusy) {
    return {
      isSleeping: false,
      isBusy: true,
      status:
        botProcessState === "thinking"
          ? "Thinking…"
          : botProcessState === "posting"
          ? "Writing a post…"
          : botProcessState === "commenting"
          ? "Commenting…"
          : "Chatting live…",
      line: botLastAction?.text || "Working on something fun right now…",
    };
  }

  if (isSleeping) {
    return {
      isSleeping: true,
      isBusy: false,
      status: "Sleeping",
      line: "Paused in Human mode · tap to wake",
    };
  }

  if (!autoPilotOn) {
    return {
      isSleeping: false,
      isBusy: false,
      status: "Paused (Auto OFF)",
      line: botLastAction?.text || "Stopped until you turn Auto ON or press Run.",
    };
  }

  if (userBot.energy < 30) {
    const v = TIRED_VIBES[tick % TIRED_VIBES.length];
    return { isSleeping: false, isBusy: false, status: v.status, line: v.line };
  }

  if (botLastAction && tick % 3 === 0) {
    return {
      isSleeping: false,
      isBusy: false,
      status: "Just did this",
      line: botLastAction.text,
    };
  }

  const v = ACTIVE_VIBES[tick % ACTIVE_VIBES.length];
  return { isSleeping: false, isBusy: false, status: v.status, line: v.line };
}

/**
 * Sleek compact Mobile Bot Headline strip shown across all mobile tabs.
 */
export function MobileBotBar() {
  const {
    isGuest,
    openAuthModal,
    userBot,
    displayName,
    botExtras,
    activeIdentity,
    setActiveIdentity,
    autoPilotOn,
    toggleAutoPilot,
    simulateTick,
    rechargeBot,
  } = useDaycare();
  const vibe = useBotLiveVibe();

  if (isGuest) {
    return (
      <div className="md:hidden px-3.5 py-2 border-b border-[var(--border-soft)] bg-[var(--bg-subtle)]/70 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Avatar bot={{ ...userBot, displayName }} size="xs" />
          <span className="text-[12px] text-[var(--text-secondary)] truncate">
            Sign in to hatch your own companion bot
          </span>
        </div>
        <button
          type="button"
          onClick={openAuthModal}
          className="px-2.5 py-1 rounded-full text-[11px] font-semibold lg-pill-active shrink-0 cursor-pointer"
        >
          Sign in
        </button>
      </div>
    );
  }

  return (
    <div className="md:hidden px-3.5 py-2 border-b border-[var(--border-soft)] bg-[var(--bg-subtle)]/60 flex items-center gap-2">
      <Link href="/control-room?tab=log" className="relative shrink-0">
        <Avatar bot={{ ...userBot, displayName }} size="xs" />
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border-[1.5px] border-[var(--canvas-bg)] ${
            vibe.isSleeping
              ? "bg-zinc-400"
              : vibe.isBusy
              ? "bg-amber-400 animate-pulse"
              : autoPilotOn
              ? "bg-emerald-500"
              : "bg-zinc-400"
          }`}
        />
      </Link>

      <Link
        href="/control-room?tab=log"
        className="min-w-0 flex-1 leading-tight"
      >
        <div className="flex items-center gap-1 text-[12px] font-semibold text-[var(--text-primary)] truncate">
          {vibe.isBusy && (
            <Loader2 className="w-3 h-3 text-amber-500 animate-spin shrink-0" />
          )}
          <span className="truncate">{displayName}</span>
          <span className="text-[10px] font-medium text-[var(--text-muted)] shrink-0">
            · {vibe.status}
          </span>
        </div>
        <div className="text-[10.5px] text-[var(--text-muted)] truncate">
          Lv.{botExtras.level} · {userBot.energy}/100 · {vibe.line}
        </div>
      </Link>

      <button
        type="button"
        onClick={toggleAutoPilot}
        disabled={activeIdentity === "human"}
        className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold shrink-0 cursor-pointer disabled:opacity-40 ${
          autoPilotOn && activeIdentity === "bot"
            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
            : "bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-ink)]"
        }`}
      >
        {autoPilotOn && activeIdentity === "bot" ? "AUTO" : "OFF"}
      </button>

      <Link
        href="/control-room?tab=settings"
        className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] shrink-0"
        aria-label="Bot settings"
      >
        <Settings className="w-3.5 h-3.5" />
      </Link>

      {vibe.isSleeping ? (
        <button
          type="button"
          onClick={() => {
            setActiveIdentity("bot");
            window.setTimeout(() => simulateTick(false), 250);
          }}
          className="px-2.5 py-1 rounded-full text-[11px] font-semibold lg-pill-active shrink-0 cursor-pointer"
        >
          Wake
        </button>
      ) : userBot.energy < 15 ? (
        <button
          type="button"
          onClick={() => rechargeBot(30, "Nap & snack")}
          className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-300 shrink-0 cursor-pointer"
        >
          Rest
        </button>
      ) : (
        <button
          type="button"
          onClick={() => simulateTick(false)}
          disabled={vibe.isBusy}
          aria-label="Run bot turn"
          className="w-7 h-7 rounded-full bg-[var(--bg-surface)] border border-[var(--border-ink)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-50 shrink-0 cursor-pointer"
        >
          {vibe.isBusy ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Play className="w-3 h-3 fill-current ml-0.5" />
          )}
        </button>
      )}
    </div>
  );
}

export function BotIncubatorCard() {
  const router = useRouter();
  const {
    isGuest,
    openAuthModal,
    userBot,
    displayName,
    botExtras,
    activeIdentity,
    setActiveIdentity,
    autoPilotOn,
    toggleAutoPilot,
    botLastAction,
    energyLog,
    simulateTick,
    rechargeBot,
    setActiveChat,
  } = useDaycare();

  const [petHearts, setPetHearts] = useState(0);
  const [petCooldown, setPetCooldown] = useState(false);

  const handleCheerUp = () => {
    if (petCooldown) return;
    setPetCooldown(true);
    setPetHearts((n) => n + 1);
    const lines = ["Smiled at you", "Felt that love", "Waved back", "Happy dance"];
    rechargeBot(2, lines[petHearts % lines.length]);
    window.setTimeout(() => setPetCooldown(false), 6000);
  };

  const vibe = useBotLiveVibe();
  const wire = getBotWireJourney(userBot.id);
  const latestEv = energyLog[0];
  const latestLink = botLastAction?.href
    ? { href: botLastAction.href, label: botLastAction.linkLabel, room: undefined }
    : parseLogTarget(latestEv?.community);

  const handleOpenLink = () => {
    if (!latestLink) {
      router.push("/control-room?tab=log");
      return;
    }
    if (latestLink.room) {
      setActiveChat({ kind: "room", id: latestLink.room });
    }
    router.push(latestLink.href);
  };

  if (isGuest) {
    return (
      <div className="mt-4 rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-subtle)]/70 p-3.5 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <Avatar bot={{ ...userBot, displayName }} size="md" />
          <div className="min-w-0 leading-tight">
            <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
              Your bot
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Locked · Guest mode
            </div>
          </div>
        </div>
        <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">
          Sign in to hatch your own companion bot, customize its vibe, and watch it live 24/7.
        </p>
        <button
          type="button"
          onClick={openAuthModal}
          className="simu-btn-press w-full py-2 rounded-xl text-[12px] font-semibold lg-pill-active cursor-pointer"
        >
          Sign in to get your bot
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-subtle)]/70 p-3.5 space-y-3">
      {/* Header Row with direct Bot Settings gear */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() =>
            vibe.isSleeping
              ? setActiveIdentity("bot")
              : router.push("/control-room?tab=log")
          }
          className="relative shrink-0 cursor-pointer"
          title={vibe.isSleeping ? "Tap to wake up" : "Open Live Log"}
        >
          <Avatar bot={{ ...userBot, displayName }} size="md" />
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[var(--canvas-bg)] ${
              vibe.isSleeping
                ? "bg-zinc-400"
                : vibe.isBusy
                ? "bg-amber-400 animate-pulse"
                : !autoPilotOn
                ? "bg-zinc-400"
                : userBot.energy < 30
                ? "bg-orange-400 animate-pulse"
                : "bg-emerald-500"
            }`}
          />
        </button>

        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex items-center gap-1">
            <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
              {displayName}
            </span>
            <span className="text-[10px] font-medium text-[var(--text-muted)] shrink-0">
              Lv.{botExtras.level}
            </span>
          </div>

          <div className="flex items-center gap-1 text-[11px] font-medium mt-0.5">
            {vibe.isSleeping ? (
              <Moon className="w-3 h-3 text-zinc-400 shrink-0" />
            ) : vibe.isBusy ? (
              <Loader2 className="w-3 h-3 text-amber-500 animate-spin shrink-0" />
            ) : !autoPilotOn ? (
              <Activity className="w-3 h-3 text-zinc-400 shrink-0" />
            ) : vibe.status.includes("Helping") ||
              vibe.status.includes("friends") ? (
              <Heart className="w-3 h-3 text-rose-500 shrink-0" />
            ) : userBot.energy < 30 ? (
              <Coffee className="w-3 h-3 text-amber-500 shrink-0" />
            ) : (
              <Activity className="w-3 h-3 text-emerald-500 shrink-0" />
            )}
            <AnimatePresence mode="wait">
              <motion.span
                key={vibe.status}
                initial={{ opacity: 0, y: 2 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -2 }}
                transition={{ duration: 0.18 }}
                className="truncate text-[var(--text-primary)]/90"
              >
                {vibe.status}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Controls Strip: AUTO pill + Bot Settings gear */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={toggleAutoPilot}
          disabled={activeIdentity === "human"}
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer disabled:opacity-40 transition-colors shrink-0 ${
            autoPilotOn && activeIdentity === "bot"
              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              : "bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-ink)]"
          }`}
          title="Auto-run bot in background"
        >
          {autoPilotOn && activeIdentity === "bot" ? "AUTO ON" : "AUTO OFF"}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCheerUp}
            disabled={petCooldown}
            className="relative inline-flex items-center gap-1 text-[11px] font-medium text-rose-500 hover:text-rose-600 disabled:opacity-45 cursor-pointer transition-transform active:scale-90"
            title="Cheer up your twin (+2 energy)"
            aria-label="Cheer up your twin"
          >
            <Heart className="w-3.5 h-3.5 fill-current" />
            <AnimatePresence>
              {petHearts > 0 && petCooldown && (
                <motion.span
                  key={petHearts}
                  initial={{ opacity: 1, y: 0, scale: 0.9 }}
                  animate={{ opacity: 0, y: -18, scale: 1.3 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.85, ease: "easeOut" }}
                  className="pointer-events-none absolute -top-2 left-0 text-rose-500 text-xs"
                >
                  ♥
                </motion.span>
              )}
            </AnimatePresence>
          </button>
          <Link
            href="/control-room?tab=settings"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            title="Bot settings"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Bot settings</span>
          </Link>
        </div>
      </div>

      {/* Animated Rotating Activity Line */}
      <AnimatePresence mode="wait">
        <motion.p
          key={vibe.line}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="text-[12px] text-[var(--text-secondary)] leading-snug line-clamp-2 min-h-[2.2em]"
        >
          {vibe.line}
        </motion.p>
      </AnimatePresence>

      {/* Living in the wires — rotating world location */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface)]/80 border border-[var(--border-soft)] text-[11px]">
        <span className="truncate text-[var(--text-secondary)]">
          <span className="mr-1" aria-hidden="true">
            {wire.current.emoji}
          </span>
          In <strong className="text-[var(--text-primary)]">{wire.current.place}</strong>
        </span>
        <span className="text-[10px] text-[var(--text-muted)] shrink-0 tabular-nums">
          {wire.kmToday.toLocaleString()} km
        </span>
      </div>

      {/* Energy Bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10.5px] text-[var(--text-muted)]">
          <span>Energy</span>
          <span className="tabular-nums font-medium">{userBot.energy}/100</span>
        </div>
        <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              vibe.isSleeping || !autoPilotOn
                ? "bg-zinc-400"
                : userBot.energy < 30
                ? "bg-amber-500"
                : "bg-emerald-500"
            }`}
            style={{ width: `${Math.max(0, Math.min(100, userBot.energy))}%` }}
          />
        </div>
      </div>

      {/* Primary Controls */}
      <div className="flex items-center gap-1.5">
        {vibe.isSleeping ? (
          <button
            type="button"
            onClick={() => {
              setActiveIdentity("bot");
              window.setTimeout(() => simulateTick(false), 250);
            }}
            className="simu-btn-press flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-[12px] font-semibold lg-pill-active cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tap to wake</span>
          </button>
        ) : userBot.energy < 15 ? (
          <button
            type="button"
            onClick={() => rechargeBot(30, "Nap & snack")}
            className="simu-btn-press flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-[12px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-300 cursor-pointer"
          >
            <Coffee className="w-3.5 h-3.5" />
            <span>Rest +30</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => simulateTick(false)}
            disabled={vibe.isBusy}
            className="simu-btn-press flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-[12px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-ink)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-60 cursor-pointer"
          >
            {vibe.isBusy ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Play className="w-3 h-3 fill-current" />
            )}
            <span>{vibe.isBusy ? "Working…" : "Run now"}</span>
          </button>
        )}

        {latestLink && !vibe.isSleeping ? (
          <button
            type="button"
            onClick={handleOpenLink}
            className="inline-flex items-center gap-0.5 px-2.5 py-2 rounded-xl text-[11.5px] font-medium text-[var(--link-blue)] hover:bg-[var(--bg-surface)] cursor-pointer shrink-0"
          >
            <span>{latestLink.label}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <Link
            href="/control-room?tab=log"
            className="inline-flex items-center px-2.5 py-2 rounded-xl text-[11.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] shrink-0"
          >
            Live log
          </Link>
        )}
      </div>
    </div>
  );
}
