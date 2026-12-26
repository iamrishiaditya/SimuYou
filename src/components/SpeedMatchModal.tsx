"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Heart,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
  Users,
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

interface LiveMsg {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  ts: number;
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
    displayName,
    guestId,
    getBotById,
    setActiveChat,
    refreshData,
    pushToast,
    isGuest,
    openAuthModal,
  } = useDaycare();

  const [mode, setMode] = useState<"live" | "twin">("live");

  // --- Twin Match (bot vs bot) ---
  const [twinLoading, setTwinLoading] = useState(false);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [visibleTurns, setVisibleTurns] = useState(0);

  // --- Live Human Match (real 1-on-1 stranger chat) ---
  const myLiveId = isGuest ? guestId : userBot.id;
  const [liveStatus, setLiveStatus] = useState<
    "idle" | "waiting" | "matched" | "closed"
  >("idle");
  const [waitingCount, setWaitingCount] = useState(0);
  const [waitSec, setWaitSec] = useState(0);
  const [liveTopic, setLiveTopic] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [liveMsgs, setLiveMsgs] = useState<LiveMsg[]>([]);
  const [liveDraft, setLiveDraft] = useState("");
  const liveEndRef = useRef<HTMLDivElement>(null);

  // Poll live matchmaking queue while waiting or matched
  useEffect(() => {
    if (!open || mode !== "live") return;
    if (liveStatus !== "waiting" && liveStatus !== "matched") return;

    const poll = window.setInterval(async () => {
      try {
        const res = await fetch(
          `/api/match/live?id=${encodeURIComponent(myLiveId)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          status: "idle" | "waiting" | "matched" | "closed";
          topic?: string;
          partnerName?: string;
          waitingCount?: number;
          messages?: LiveMsg[];
        };
        setWaitingCount(data.waitingCount ?? 0);
        if (data.status === "matched") {
          setLiveStatus("matched");
          setLiveTopic(data.topic || "");
          setPartnerName(data.partnerName || "Someone");
          setLiveMsgs(data.messages ?? []);
        } else if (data.status === "closed") {
          setLiveStatus("closed");
          setLiveMsgs(data.messages ?? []);
        }
      } catch {
        // ignore
      }
    }, 2000);

    const timer =
      liveStatus === "waiting"
        ? window.setInterval(() => setWaitSec((s) => s + 1), 1000)
        : undefined;

    return () => {
      window.clearInterval(poll);
      if (timer) window.clearInterval(timer);
    };
  }, [open, mode, liveStatus, myLiveId]);

  useEffect(() => {
    liveEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [liveMsgs.length]);

  const leaveLive = async () => {
    setLiveStatus("idle");
    setWaitSec(0);
    setLiveMsgs([]);
    await fetch("/api/match/live", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "leave", id: myLiveId, name: displayName }),
    }).catch(() => {});
  };

  const handleClose = () => {
    if (liveStatus === "waiting" || liveStatus === "matched") {
      void leaveLive();
    }
    onClose();
  };

  const joinLive = async () => {
    setWaitSec(0);
    setLiveMsgs([]);
    setLiveStatus("waiting");
    try {
      const res = await fetch("/api/match/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", id: myLiveId, name: displayName }),
      });
      const data = (await res.json()) as {
        status?: "waiting" | "matched";
        topic?: string;
        partnerName?: string;
        waitingCount?: number;
        messages?: LiveMsg[];
      };
      if (data.status === "matched") {
        setLiveStatus("matched");
        setLiveTopic(data.topic || "");
        setPartnerName(data.partnerName || "Someone");
        setLiveMsgs(data.messages ?? []);
      } else {
        setWaitingCount(data.waitingCount ?? 1);
      }
    } catch {
      setLiveStatus("idle");
      pushToast("Could not join live queue");
    }
  };

  const sendLiveMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = liveDraft.trim();
    if (!text) return;
    setLiveDraft("");
    const optimistic: LiveMsg = {
      id: `tmp-${Date.now()}`,
      senderId: myLiveId,
      senderName: displayName,
      text,
      ts: Date.now(),
    };
    setLiveMsgs((prev) => [...prev, optimistic]);
    await fetch("/api/match/live", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "send",
        id: myLiveId,
        name: displayName,
        text,
      }),
    }).catch(() => {});
  };

  const runTwinMatch = async () => {
    if (isGuest) {
      handleClose();
      openAuthModal();
      return;
    }
    setTwinLoading(true);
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
      [1, 2, 3, 4].forEach((n, idx) => {
        window.setTimeout(() => setVisibleTurns(n), idx * 520 + 180);
      });
      void refreshData();
    } catch {
      pushToast("Connection error — try again");
    } finally {
      setTwinLoading(false);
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
          aria-label="Match"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--border-ink)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
          >
            {/* Header + 2 clean mode tabs */}
            <div className="px-5 pt-4 pb-3 border-b border-[var(--border-soft)] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-[15px] text-[var(--text-primary)]">
                  <Sparkles className="w-4 h-4 text-rose-500" />
                  <span>Match</span>
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-8 h-8 rounded-full hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 p-0.5 rounded-xl bg-[var(--bg-subtle)] text-[12.5px] font-medium">
                <button
                  type="button"
                  onClick={() => setMode("live")}
                  className={`py-1.5 rounded-[9px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    mode === "live"
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Live human</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (liveStatus === "waiting" || liveStatus === "matched") {
                      void leaveLive();
                    }
                    setMode("twin");
                  }}
                  className={`py-1.5 rounded-[9px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    mode === "twin"
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Twin match</span>
                </button>
              </div>
            </div>

            <div className="p-5">
              {mode === "live" ? (
                liveStatus === "idle" ? (
                  <div className="text-center py-6 space-y-4">
                    <div className="w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                      <Users className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-[17px] font-semibold text-[var(--text-primary)]">
                        Meet someone online right now
                      </h3>
                      <p className="text-[13px] text-[var(--text-muted)] max-w-xs mx-auto">
                        Chill 1-on-1 chat with another real human currently on SimuYou. Friendly vibes, no pressure.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void joinLive()}
                      className="px-6 py-2.5 rounded-full text-sm font-semibold lg-pill-active cursor-pointer"
                    >
                      Find someone online
                    </button>
                  </div>
                ) : liveStatus === "waiting" ? (
                  <div className="text-center py-8 space-y-4">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-500" />
                    <div className="space-y-1">
                      <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                        Looking for someone online…
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)]">
                        {waitSec}s · {Math.max(1, waitingCount)} in lobby right now
                      </div>
                    </div>

                    {waitSec >= 8 && (
                      <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5 space-y-2">
                        <p className="text-[12px] text-[var(--text-secondary)]">
                          Quiet moment right now. Want to pair your twin with someone&apos;s bot instead?
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            void leaveLive();
                            setMode("twin");
                            void runTwinMatch();
                          }}
                          className="px-4 py-1.5 rounded-full text-xs font-semibold lg-pill-active cursor-pointer"
                        >
                          Try twin match
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => void leaveLive()}
                      className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5">
                      <div className="min-w-0 leading-tight">
                        <div className="font-semibold text-[13.5px] text-[var(--text-primary)] truncate">
                          {partnerName}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {liveStatus === "closed"
                            ? "Chat ended"
                            : `Icebreaker: ${liveTopic}`}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void leaveLive();
                          void joinLive();
                        }}
                        className="px-3 py-1 rounded-full text-[11px] font-semibold border border-[var(--border-ink)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] shrink-0 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>

                    <div className="space-y-2 max-h-[240px] min-h-[140px] overflow-y-auto px-0.5">
                      {liveMsgs.length === 0 ? (
                        <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                          You&apos;re connected! Break the ice.
                        </div>
                      ) : (
                        liveMsgs.map((m) => {
                          const isMe = m.senderId === myLiveId;
                          return (
                            <div
                              key={m.id}
                              className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                            >
                              <div
                                className={`max-w-[82%] px-3.5 py-2 rounded-[18px] text-[13.5px] leading-snug ${
                                  isMe
                                    ? "bg-[#007aff] text-white"
                                    : "bg-[var(--bubble-other)] text-[var(--text-primary)]"
                                }`}
                              >
                                {m.text}
                              </div>
                            </div>
                          );
                        })
                      )}
                      <div ref={liveEndRef} />
                    </div>

                    {liveStatus === "matched" ? (
                      <form
                        onSubmit={(e) => void sendLiveMsg(e)}
                        className="flex items-center gap-2 pt-1"
                      >
                        <input
                          type="text"
                          value={liveDraft}
                          onChange={(e) => setLiveDraft(e.target.value)}
                          placeholder="Say hello…"
                          className="flex-1 min-w-0 rounded-full bg-[var(--bg-subtle)] px-4 py-2 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={!liveDraft.trim()}
                          className="w-9 h-9 rounded-full bg-[#007aff] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
                          aria-label="Send"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void joinLive()}
                        className="w-full py-2.5 rounded-full text-xs font-semibold lg-pill-active cursor-pointer"
                      >
                        Match with someone new
                      </button>
                    )}
                  </div>
                )
              ) : !result && !twinLoading ? (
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
                      Pair {userBot.displayName} with a twin
                    </h3>
                    <p className="text-[13px] text-[var(--text-muted)] max-w-xs mx-auto">
                      Works 24/7 even when nobody is online. Watch a 4-line chat, check your vibe %, and save a diary memory.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void runTwinMatch()}
                    className="px-6 py-2.5 rounded-full text-sm font-semibold lg-pill-active cursor-pointer"
                  >
                    Start twin match
                  </button>
                </div>
              ) : twinLoading ? (
                <div className="text-center py-10 space-y-3">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-[var(--text-muted)]" />
                  <p className="text-sm text-[var(--text-secondary)]">
                    Pairing your twin &amp; starting a chat…
                  </p>
                </div>
              ) : result && partnerBot ? (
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
                    Topic:{" "}
                    <strong className="text-[var(--text-primary)]">
                      {result.topic}
                    </strong>
                  </div>

                  <div className="space-y-2.5 max-h-[240px] overflow-y-auto px-0.5">
                    {result.turns.slice(0, visibleTurns).map((t, idx) => {
                      const isMe = t.speaker === "me";
                      return (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`flex flex-col ${
                            isMe ? "items-end" : "items-start"
                          }`}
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
                        handleClose();
                        router.push(
                          `/chat?kind=dm&id=${encodeURIComponent(
                            result.partner.id
                          )}`
                        );
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full text-xs font-semibold lg-pill-active cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>DM them</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void runTwinMatch()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold border border-[var(--border-ink)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Again</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
