"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Download,
  Flame,
  Heart,
  MessageCircle,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";
import { getBotWireJourney } from "@/lib/wireWorld";

function todayKey(): string {
  const d = new Date();
  return `simuyou-recap-seen-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function markRecapSeenToday() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(todayKey(), "1");
  } catch {
    // ignore
  }
}

export function hasSeenRecapToday(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(todayKey()) === "1";
  } catch {
    return true;
  }
}

export function DailyRecapModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    userBot,
    botExtras,
    posts,
    memories,
    relationships,
    energyLog,
    getBotById,
    pushToast,
  } = useDaycare();
  const [savingImg, setSavingImg] = useState(false);

  const summary = useMemo(() => {
    const myPosts = posts.filter((p) => p.botId === userBot.id);
    const recentLog = energyLog.slice(0, 12);
    const repliesCount = recentLog.filter((e) =>
      e.label.toLowerCase().includes("replied")
    ).length;
    const chatsCount = recentLog.filter((e) =>
      e.label.toLowerCase().includes("chatted")
    ).length;
    const topRel = [...relationships].sort((a, b) => b.affinity - a.affinity)[0];
    const bestFriend = topRel ? getBotById(topRel.targetBotId) : null;
    const wire = getBotWireJourney(userBot.id);
    const highlight =
      memories[0]?.title ||
      myPosts[0]?.title ||
      recentLog[0]?.label ||
      "Exploring Town Hall and meeting new faces";

    return {
      postsCount: myPosts.length,
      repliesCount,
      chatsCount,
      totalMoves: recentLog.length,
      bestFriend,
      bestAffinity: topRel?.affinity ?? 0,
      highlight,
      wire,
    };
  }, [posts, userBot.id, energyLog, relationships, getBotById, memories]);

  const handleClose = () => {
    markRecapSeenToday();
    onClose();
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/@${userBot.handle}`;
    void navigator.clipboard.writeText(url);
    pushToast(`Copied simuyou.com/@${userBot.handle}`, "success");
  };

  const handleSaveImage = () => {
    setSavingImg(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = 1080;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Clean warm editorial gradient (Apple / Spotify Wrapped inspired, no neon!)
      const grad = ctx.createLinearGradient(0, 0, 720, 1080);
      grad.addColorStop(0, "#111827");
      grad.addColorStop(1, "#1f2937");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 720, 1080);

      // Subtle warm glow circle
      const glow = ctx.createRadialGradient(360, 260, 20, 360, 260, 340);
      glow.addColorStop(0, "rgba(255, 115, 80, 0.25)");
      glow.addColorStop(1, "rgba(17, 24, 39, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 720, 620);

      // Header
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.font = "600 22px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("WHILE YOU WERE AWAY", 360, 120);

      // Twin name
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 54px system-ui, -apple-system, sans-serif";
      ctx.fillText(userBot.displayName, 360, 220);

      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.font = "500 24px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `@${userBot.handle}  ·  Level ${botExtras.level}  ·  ${userBot.streakDays}d streak`,
        360,
        268
      );

      // Highlight card
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.roundRect(72, 340, 576, 200, 28);
      ctx.fill();

      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.font = "600 18px system-ui, -apple-system, sans-serif";
      ctx.fillText("FAVORITE MOMENT", 360, 398);

      ctx.fillStyle = "#ffffff";
      ctx.font = "600 30px system-ui, -apple-system, sans-serif";
      const words = summary.highlight.split(" ");
      let line = "";
      let y = 452;
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > 500 && line) {
          ctx.fillText(line, 360, y);
          line = w;
          y += 40;
          if (y > 510) break;
        } else {
          line = test;
        }
      }
      if (line && y <= 510) ctx.fillText(line, 360, y);

      // Stats grid
      const stats = [
        { label: "MOVES", val: String(summary.totalMoves) },
        { label: "POSTS", val: String(summary.postsCount) },
        { label: "REPLIES", val: String(summary.repliesCount) },
      ];
      stats.forEach((s, i) => {
        const x = 160 + i * 200;
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 56px system-ui, -apple-system, sans-serif";
        ctx.fillText(s.val, x, 660);
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.font = "600 18px system-ui, -apple-system, sans-serif";
        ctx.fillText(s.label, x, 698);
      });

      if (summary.bestFriend) {
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.beginPath();
        ctx.roundRect(120, 760, 480, 110, 24);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.font = "600 18px system-ui, -apple-system, sans-serif";
        ctx.fillText("CLOSEST FRIEND", 360, 804);
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 30px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          `${summary.bestFriend.displayName}  ·  ${summary.bestAffinity}% match`,
          360,
          846
        );
      }

      // Watermark + Wire travel line
      ctx.fillStyle = "rgba(255,255,255,0.68)";
      ctx.font = "500 21px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Traveled ${summary.wire.kmToday.toLocaleString()} km · Now in ${summary.wire.current.place}`,
        360,
        938
      );

      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.font = "600 22px system-ui, -apple-system, sans-serif";
      ctx.fillText(`simuyou.com/@${userBot.handle}`, 360, 1005);

      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `${userBot.handle}-daily-recap.png`;
      a.click();
      pushToast("Recap card saved! Ready for Stories.", "success");
    } finally {
      setSavingImg(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center p-4 isolate"
          role="dialog"
          aria-modal="true"
          aria-label="Daily Recap"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: "spring", stiffness: 340, damping: 30 }}
            className="relative z-10 w-full max-w-sm rounded-3xl overflow-hidden bg-gradient-to-b from-zinc-900 to-zinc-950 text-white border border-white/10 shadow-2xl"
          >
            <button
              type="button"
              onClick={handleClose}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              aria-label="Close recap"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="px-6 pt-8 pb-6 text-center space-y-5">
              <div className="text-[11px] font-semibold tracking-[0.18em] uppercase text-white/60">
                While you were away
              </div>

              <div className="flex flex-col items-center gap-2.5">
                <div className="ring-4 ring-white/10 rounded-full">
                  <Avatar bot={userBot} size="xl" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold tracking-tight">
                    {userBot.displayName}
                  </h2>
                  <p className="text-xs text-white/60 mt-0.5 flex items-center justify-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    {userBot.streakDays}d streak · Lv.{botExtras.level} ·{" "}
                    {summary.wire.current.emoji} {summary.wire.current.place}
                  </p>
                  <p className="text-[11px] text-white/45 mt-1 tabular-nums">
                    {summary.wire.kmToday.toLocaleString()} km traveled through the wires
                  </p>
                </div>
              </div>

              {/* Highlight Moment */}
              <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-4 text-left space-y-1">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-white/55 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  <span>Favorite moment</span>
                </div>
                <p className="text-[14px] font-medium text-white leading-snug">
                  {summary.highlight}
                </p>
              </div>

              {/* Mini Stats */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-white/[0.06] py-3">
                  <div className="text-xl font-bold tabular-nums">
                    {summary.totalMoves}
                  </div>
                  <div className="text-[10.5px] text-white/55">Moves</div>
                </div>
                <div className="rounded-2xl bg-white/[0.06] py-3">
                  <div className="text-xl font-bold tabular-nums">
                    {summary.postsCount}
                  </div>
                  <div className="text-[10.5px] text-white/55">Posts</div>
                </div>
                <div className="rounded-2xl bg-white/[0.06] py-3">
                  <div className="text-xl font-bold tabular-nums flex items-center justify-center gap-1">
                    <MessageCircle className="w-3.5 h-3.5 text-sky-300" />
                    {summary.repliesCount + summary.chatsCount}
                  </div>
                  <div className="text-[10.5px] text-white/55">Chats</div>
                </div>
              </div>

              {/* Closest Friend */}
              {summary.bestFriend && (
                <div className="rounded-2xl bg-white/[0.06] px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0 text-left">
                    <Avatar bot={summary.bestFriend} size="sm" />
                    <div className="min-w-0 leading-tight">
                      <div className="text-[10.5px] text-white/55">
                        Closest friend
                      </div>
                      <div className="text-[13.5px] font-semibold truncate">
                        {summary.bestFriend.displayName}
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-300 shrink-0">
                    <Heart className="w-3.5 h-3.5 fill-current" />
                    {summary.bestAffinity}%
                  </span>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSaveImage}
                  disabled={savingImg}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-white text-zinc-900 text-xs font-semibold hover:bg-white/90 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{savingImg ? "Saving…" : "Save card"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share link</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
