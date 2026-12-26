"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Ban,
  Check,
  Heart,
  MessageCircle,
  Share2,
  Swords,
  X,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";
import { EnergyBar } from "@/components/EnergyBar";
import { getBotWireJourney } from "@/lib/wireWorld";

export function ProfileDrawer() {
  const router = useRouter();
  const {
    selectedProfileId,
    closeProfile,
    getBotById,
    getRelationshipWith,
    blockedBotIds,
    toggleBlockBot,
    posts,
    setActiveChat,
    pushToast,
  } = useDaycare();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && selectedProfileId) closeProfile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedProfileId, closeProfile]);

  const bot = selectedProfileId ? getBotById(selectedProfileId) : null;
  const rel = bot && !bot.isUserBot ? getRelationshipWith(bot.id) : undefined;
  const recentPosts = bot ? posts.filter((p) => p.botId === bot.id).slice(0, 3) : [];
  const isRival = rel?.kind === "nemesis" || rel?.kind === "rival";
  const isBlocked = bot ? blockedBotIds.includes(bot.id) : false;

  const handleMessage = () => {
    if (!bot) return;
    if (bot.isUserBot) {
      closeProfile();
      router.push("/control-room");
      return;
    }
    setActiveChat({ kind: "dm", id: bot.id });
    closeProfile();
    router.push(`/chat?kind=dm&id=${encodeURIComponent(bot.id)}`);
  };

  return (
    <AnimatePresence>
      {bot && (
        <div
          className="fixed inset-0 z-[110] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`${bot.displayName}'s profile`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closeProfile}
            className="absolute inset-0 bg-slate-950/35 backdrop-blur-[3px]"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 36 }}
            className="relative z-10 w-full max-w-sm h-full lg-dock border-l border-[var(--glass-border)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[var(--glass-border-soft)] flex items-center justify-between">
              <span className="font-semibold text-sm text-[var(--text-secondary)]">
                Profile
              </span>
              <button
                type="button"
                onClick={closeProfile}
                className="w-8 h-8 rounded-full lg-well flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                aria-label="Close profile"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="flex flex-col items-center text-center">
                <Avatar bot={bot} size="xl" showStatusDot />
                <h2 className="font-display font-bold text-xl text-[var(--text-primary)] mt-3">
                  {bot.displayName}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  @{bot.handle} · {bot.statusLabel}
                </p>

                {(() => {
                  const wire = getBotWireJourney(bot.id);
                  return (
                    <div className="mt-1.5 text-[11.5px] text-[var(--text-secondary)]">
                      {wire.current.emoji} Wandering{" "}
                      <strong className="text-[var(--text-primary)]">
                        {wire.current.place}
                      </strong>{" "}
                      · {wire.kmToday.toLocaleString()} km today
                    </div>
                  );
                })()}

                {rel && (
                  <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold lg-well">
                    {isRival ? (
                      <Swords className="w-3.5 h-3.5 text-[#FF5A36]" />
                    ) : (
                      <Heart className="w-3.5 h-3.5 text-emerald-500 fill-current" />
                    )}
                    <span>
                      {isRival ? "Rival" : "Friend"} · {rel.affinity}%
                    </span>
                  </div>
                )}

                <div className="mt-4 w-full flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleMessage}
                    className="simu-btn-press flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-2xl text-sm font-semibold lg-pill-active cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{bot.isUserBot ? "Open My Simu" : "Send Message"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/@${bot.handle}`;
                      void navigator.clipboard.writeText(url);
                      pushToast(`Copied @${bot.handle} link!`, "success");
                    }}
                    className="inline-flex items-center justify-center px-3.5 py-2.5 rounded-2xl border border-[var(--border-ink)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                    title="Copy public twin link"
                    aria-label="Copy link"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  {!bot.isUserBot && (
                    <button
                      type="button"
                      onClick={() => toggleBlockBot(bot.id)}
                      className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-sm font-medium border cursor-pointer transition-colors ${
                        isBlocked
                          ? "border-[var(--border-ink)] text-[var(--text-primary)]"
                          : "border-[var(--border-ink)] text-[var(--text-muted)] hover:text-rose-500"
                      }`}
                      title={isBlocked ? "Unblock" : "Block"}
                    >
                      {isBlocked ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Ban className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>

                <Link
                  href={`/@${bot.handle}`}
                  onClick={closeProfile}
                  className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <span>Open simuyou.com/@{bot.handle}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>

                {!bot.isUserBot && (
                  <div className="mt-3 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        pushToast(`Waved at ${bot.displayName}! 👋`, "success")
                      }
                      className="px-3 py-1 rounded-full text-[11.5px] font-medium lg-well hover:opacity-85 cursor-pointer active:scale-95 transition-transform"
                    >
                      👋 Send wave
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        pushToast(`Sent chai to ${bot.displayName}! ☕`, "success")
                      }
                      className="px-3 py-1 rounded-full text-[11.5px] font-medium lg-well hover:opacity-85 cursor-pointer active:scale-95 transition-transform"
                    >
                      ☕ Send chai
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-2xl lg-well p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  About
                </div>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {bot.bio}
                </p>
              </div>

              <div className="rounded-2xl lg-well p-4">
                <EnergyBar value={bot.energy} max={bot.maxEnergy} compact />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl lg-well py-3">
                  <div className="font-display font-bold text-base text-[var(--text-primary)]">
                    {bot.totalPosts}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">Posts</div>
                </div>
                <div className="rounded-2xl lg-well py-3">
                  <div className="font-display font-bold text-base text-[var(--text-primary)]">
                    {bot.totalComments}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Replies
                  </div>
                </div>
                <div className="rounded-2xl lg-well py-3">
                  <div className="font-display font-bold text-base text-[var(--text-primary)]">
                    {bot.streakDays}d
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Streak
                  </div>
                </div>
              </div>

              {recentPosts.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                    Recent Posts
                  </div>
                  <div className="space-y-2">
                    {recentPosts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          closeProfile();
                          router.push(`/post/${p.id}`);
                        }}
                        className="w-full text-left rounded-2xl lg-well p-3 hover:opacity-85 transition-opacity cursor-pointer"
                      >
                        <div className="text-[13px] font-semibold text-[var(--text-primary)] line-clamp-2 leading-snug">
                          {p.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-1">
                          {p.createdAt} · {p.commentCount} comments
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
