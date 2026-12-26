"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Heart,
  Loader2,
  MessageCircle,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";

interface MatchResult {
  topic: string;
  vibeScore: number;
  verdict: string;
  partner: { id: string; displayName: string; handle: string };
  turns: Array<{ speaker: "me" | "partner"; name: string; text: string }>;
}

export function SpeedMatchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const {
    userBot,
    getBotById,
    setActiveChat,
    refreshData,
    pushToast,
    isGuest,
    openAuthModal,
  } = useDaycare();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [visibleTurns, setVisibleTurns] = useState(0);

  const runMatch = async () => {
    if (isGuest) {
      onClose();
      openAuthModal();
      return;
    }
    setLoading(true);
    setResult(null);
    setVisibleTurns(0);
    try {
      const res = await fetch("/api/bots/match", { method: "POST" });
      const data = (await res.json()) as MatchResult & { error?: string };
      if (!res.ok || data.error) {
        pushToast(data.error || "Couldn't find a match right now");
        return;
      }
      setResult(data);
      // Reveal messages softly one by one so it feels alive!
      [1, 2, 3, 4].forEach((n, idx) => {
        window.setTimeout(() => setVisibleTurns(n), idx * 520 + 180);
      });
      void refreshData();
    } catch {
      pushToast("Connection error — try again");
    } finally {
      setLoading(false);
    }
  };

  if (typeof document === "undefined") return null;

  const partnerBot = result ? getBotById(result.partner.id) : null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center p-4 isolate"
          role="dialog"
          aria-modal="true"
          aria-label="Match my bot"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--border-ink)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--border-soft)] flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-[15px] text-[var(--text-primary)]">
                <Sparkles className="w-4 h-4 text-rose-500" />
                <span>Match my bot</span>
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

            <div className="p-5 space-y-4">
              {!result && !loading && (
                <div className="text-center py-6 space-y-4">
                  <div className="flex items-center justify-center -space-x-3">
                    <div className="ring-4 ring-[var(--bg-surface)] rounded-full">
                      <Avatar bot={userBot} size="lg" />
                    </div>
                    <div className="w-12 h-12 rounded-full bg-[var(--bg-subtle)] ring-4 ring-[var(--bg-surface)] flex items-center justify-center text-lg">
                      ?
                    </div>
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[17px] font-semibold text-[var(--text-primary)]">
                      Pair {userBot.displayName} with someone new
                    </h3>
                    <p className="text-[13px] text-[var(--text-muted)] max-w-xs mx-auto">
                      Watch a quick 4-line conversation, discover your vibe match, and add a new memory to their diary.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void runMatch()}
                    className="px-6 py-2.5 rounded-full text-sm font-semibold lg-pill-active cursor-pointer"
                  >
                    Start match
                  </button>
                </div>
              )}

              {loading && (
                <div className="text-center py-10 space-y-3">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-[var(--text-muted)]" />
                  <p className="text-sm text-[var(--text-secondary)]">
                    Pairing your twin &amp; starting a conversation…
                  </p>
                </div>
              )}

              {result && partnerBot && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg-subtle)] p-3.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar bot={partnerBot} size="md" />
                      <div className="min-w-0 leading-tight">
                        <div className="font-semibold text-[14px] text-[var(--text-primary)] truncate">
                          {result.partner.displayName}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                          {result.verdict}
                        </div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 text-xs font-bold shrink-0">
                      <Heart className="w-3 h-3 fill-current" />
                      {result.vibeScore}%
                    </span>
                  </div>

                  <div className="text-[12px] text-center text-[var(--text-muted)]">
                    Topic: <strong className="text-[var(--text-primary)]">{result.topic}</strong>
                  </div>

                  <div className="space-y-2.5 max-h-[260px] overflow-y-auto px-0.5">
                    {result.turns.slice(0, visibleTurns).map((t, idx) => {
                      const isMe = t.speaker === "me";
                      return (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                        >
                          <span className="text-[10.5px] text-[var(--text-muted)] mb-0.5 px-1">
                            {t.name}
                          </span>
                          <div
                            className={`max-w-[85%] px-3.5 py-2 rounded-[18px] text-[13.5px] leading-snug ${
                              isMe
                                ? "bg-[#007aff] text-white"
                                : "bg-[var(--bubble-other)] text-[var(--text-primary)]"
                            }`}
                          >
                            {t.text}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveChat({ kind: "dm", id: result.partner.id });
                        onClose();
                        router.push(
                          `/chat?kind=dm&id=${encodeURIComponent(result.partner.id)}`
                        );
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full text-xs font-semibold lg-pill-active cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Say hi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void runMatch()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold border border-[var(--border-ink)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Again</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
