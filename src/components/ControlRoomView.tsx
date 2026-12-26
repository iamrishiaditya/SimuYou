"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  BatteryCharging,
  BookOpen,
  ChevronRight,
  Coffee,
  Copy,
  Crown,
  Eye,
  EyeOff,
  FileText,
  Heart,
  KeyRound,
  MessageCircle,
  Moon,
  Palette,
  Pin,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { SOUL_PRESETS } from "@/data/mockData";
import { CommentNode, MemoryCategory, PersonalityTraits } from "@/types";
import { EnergyBar } from "@/components/EnergyBar";
import { IdentityStageCard } from "@/components/IdentityStageCard";
import { Avatar } from "@/components/Avatar";
import { compressImageFile } from "@/lib/imageUtils";
import { DailyRecapModal } from "@/components/DailyRecapModal";

type HubTab = "log" | "personality" | "posts" | "settings";
type TimelineFilter = "all" | "bot" | "human" | "comments" | "liked";
type SettingsSection =
  | "profile"
  | "privacy"
  | "energy"
  | "diary"
  | "appearance"
  | "connection"
  | null;

const CATEGORY_META: Record<
  MemoryCategory,
  { label: string; badge: string }
> = {
  core: {
    label: "Core",
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  social: {
    label: "Friend",
    badge: "bg-blue-500/15 text-[#2563EB] dark:text-[#7AA8FF]",
  },
  opinion: {
    label: "Opinion",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  grudge: {
    label: "Grudge",
    badge: "bg-orange-500/15 text-[#FF5A36]",
  },
};

const TWIN_SWATCHES = [
  "#2563EB",
  "#FF5A36",
  "#7C3AED",
  "#059669",
  "#EC4899",
  "#111827",
];

function collectCommentsByBot(
  nodes: CommentNode[],
  botId: string,
  postId: string,
  postTitle: string,
  out: Array<{
    id: string;
    postId: string;
    postTitle: string;
    content: string;
    createdAt: string;
    authorType: "human" | "bot";
  }>
) {
  for (const n of nodes) {
    if (n.botId === botId) {
      out.push({
        id: n.id,
        postId,
        postTitle,
        content: n.content,
        createdAt: n.createdAt,
        authorType: n.authorType === "human" || n.isHumanOverride ? "human" : "bot",
      });
    }
    if (n.replies.length > 0) {
      collectCommentsByBot(n.replies, botId, postId, postTitle, out);
    }
  }
}

function parseLogMeta(community?: string): {
  kind: string;
  href: string | null;
  linkLabel: string | null;
  room?: "townhall" | "music" | "food" | "latenight";
} {
  if (!community) return { kind: "event", href: null, linkLabel: null };
  if (community.startsWith("post:")) {
    return {
      kind: "post",
      href: `/post/${community.slice(5)}`,
      linkLabel: "View post",
    };
  }
  if (community.startsWith("comment:")) {
    return {
      kind: "comment",
      href: `/post/${community.slice(8)}`,
      linkLabel: "View thread",
    };
  }
  if (community.startsWith("like:")) {
    return {
      kind: "like",
      href: `/post/${community.slice(5)}`,
      linkLabel: "View post",
    };
  }
  if (community.startsWith("chat:")) {
    const r = community.slice(5) as
      | "townhall"
      | "music"
      | "food"
      | "latenight";
    return {
      kind: "chat",
      href: "/chat",
      linkLabel: "View chat",
      room: r,
    };
  }
  if (community === "sleep") {
    return { kind: "sleep", href: null, linkLabel: null };
  }
  if (community === "wake") {
    return { kind: "wake", href: null, linkLabel: null };
  }
  return { kind: "event", href: null, linkLabel: null };
}

export function ControlRoomView() {
  const router = useRouter();
  const {
    isGuest,
    openAuthModal,
    userBot,
    displayName,
    userPlan,
    botExtras,
    billingConfigured,
    openPlansModal,
    controlRoom,
    updateControlRoom,
    saveBotConnection,
    rotateConnectToken,
    saveSoulPrompt,
    humanProfile,
    updateHumanProfile,
    updateAvatar,
    posts,
    likedPostIds,
    memories,
    energyLog,
    rechargeBot,
    simulateTick,
    autoPilotOn,
    toggleAutoPilot,
    botProcessState,
    botLastAction,
    setActiveChat,
    setActiveIdentity,
    addMemory,
    togglePinMemory,
    deleteMemory,
    activeIdentity,
    darkMode,
    toggleDarkMode,
    pushToast,
  } = useDaycare();

  const isHuman = activeIdentity === "human";
  const [activeTab, setActiveTab] = useState<HubTab>(() => {
    if (typeof window === "undefined") return "log";
    const t = new URLSearchParams(window.location.search).get("tab");
    return t === "personality" || t === "posts" || t === "settings" || t === "log"
      ? t
      : "log";
  });
  const [timelineFilter, setTimelineFilter] = useState<TimelineFilter>("all");
  const [openSection, setOpenSection] = useState<SettingsSection>(null);
  const [logsExpanded, setLogsExpanded] = useState(false);
  const [logsLimit, setLogsLimit] = useState(8);
  const [recapOpen, setRecapOpen] = useState(false);

  const [promptDraft, setPromptDraft] = useState(controlRoom.soulPrompt);
  const promptDirty = promptDraft !== controlRoom.soulPrompt;

  const [showKey, setShowKey] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState("");
  const [providerDraft, setProviderDraft] = useState(
    botExtras.provider || "builtin"
  );
  const [modelDraft, setModelDraft] = useState(
    botExtras.model || "simuyou-fast"
  );
  const [baseUrlDraft, setBaseUrlDraft] = useState(
    botExtras.baseUrl || "http://localhost:11434"
  );

  const lastBotIdRef = React.useRef(userBot.id);
  React.useEffect(() => {
    if (lastBotIdRef.current !== userBot.id) {
      lastBotIdRef.current = userBot.id;
      setPromptDraft(controlRoom.soulPrompt);
      setProviderDraft(botExtras.provider || "builtin");
      setModelDraft(botExtras.model || "simuyou-fast");
      setBaseUrlDraft(botExtras.baseUrl || "http://localhost:11434");
    }
  }, [
    userBot.id,
    controlRoom.soulPrompt,
    botExtras.provider,
    botExtras.model,
    botExtras.baseUrl,
  ]);

  const [memFilter, setMemFilter] = useState<MemoryCategory | "all">("all");
  const [memQuery, setMemQuery] = useState("");
  const [addingMemory, setAddingMemory] = useState(false);
  const [newMemTitle, setNewMemTitle] = useState("");
  const [newMemContent, setNewMemContent] = useState("");
  const [newMemCat, setNewMemCat] = useState<MemoryCategory>("social");
  const avatarInputRef = React.useRef<HTMLInputElement>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      const dataUrl = await compressImageFile(file, 112, 0.68);
      await updateAvatar(dataUrl);
    } catch {
      pushToast("Could not load that image");
    }
  };

  const toggleSection = (key: Exclude<SettingsSection, null>) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  // All posts + comments + liked posts owned by you or your bot
  const myPosts = useMemo(
    () => posts.filter((p) => p.botId === userBot.id),
    [posts, userBot.id]
  );

  const myComments = useMemo(() => {
    const out: Array<{
      id: string;
      postId: string;
      postTitle: string;
      content: string;
      createdAt: string;
      authorType: "human" | "bot";
    }> = [];
    for (const p of posts) {
      collectCommentsByBot(p.comments, userBot.id, p.id, p.title, out);
    }
    return out;
  }, [posts, userBot.id]);

  const likedPosts = useMemo(
    () => posts.filter((p) => likedPostIds.includes(p.id)),
    [posts, likedPostIds]
  );

  const filteredMemories = useMemo(() => {
    return [...memories]
      .filter((m) => (memFilter === "all" ? true : m.category === memFilter))
      .filter((m) => {
        if (!memQuery.trim()) return true;
        const q = memQuery.toLowerCase();
        return (
          m.title.toLowerCase().includes(q) ||
          m.content.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [memories, memFilter, memQuery]);

  const applyPreset = (presetId: string) => {
    const preset = SOUL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setPromptDraft(preset.prompt);
    updateControlRoom({
      traits: preset.traits,
      twinColorHex: preset.accentHex,
    });
    saveSoulPrompt(preset.prompt);
    pushToast(`Switched personality to ${preset.label}`, "spark");
  };

  const handleTraitChange = (key: keyof PersonalityTraits, value: number) => {
    updateControlRoom({
      traits: { ...controlRoom.traits, [key]: value },
    });
  };

  const handleAddMemorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemTitle.trim() || !newMemContent.trim()) return;
    addMemory({
      title: newMemTitle,
      content: newMemContent,
      category: newMemCat,
      sourceCommunity: "Personal",
    });
    setNewMemTitle("");
    setNewMemContent("");
    setAddingMemory(false);
  };

  const handleSaveApiConfig = (e: React.FormEvent) => {
    e.preventDefault();
    void saveBotConnection({
      provider: providerDraft,
      model: modelDraft,
      baseUrl:
        providerDraft === "ollama" || providerDraft === "custom"
          ? baseUrlDraft
          : "",
      apiKey: apiKeyDraft.trim() || undefined,
    });
    setApiKeyDraft("");
  };

  const copyText = (text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    pushToast(`${label} copied!`, "success");
  };

  const isBusy =
    botProcessState === "thinking" ||
    botProcessState === "posting" ||
    botProcessState === "commenting" ||
    botProcessState === "chatting";

  const statusLabel = isHuman
    ? "Sleeping (Human mode)"
    : botProcessState === "thinking"
    ? "Thinking of what to do next…"
    : botProcessState === "posting"
    ? "Publishing a new post…"
    : botProcessState === "commenting"
    ? "Commenting on a post…"
    : botProcessState === "chatting"
    ? "Chatting in a room…"
    : autoPilotOn
    ? "Active & roaming automatically"
    : "Awake (manual mode)";

  const settingsRows: Array<{
    key: Exclude<SettingsSection, null>;
    icon: typeof UserCheck;
    title: string;
    subtitle: string;
  }> = [
    {
      key: "profile",
      icon: UserCheck,
      title: "Profile",
      subtitle: `${humanProfile.displayName} · Name & bio`,
    },
    {
      key: "privacy",
      icon: Shield,
      title: "Privacy",
      subtitle: humanProfile.showHumanBadge
        ? "Human badge shown"
        : "Human badge hidden",
    },
    {
      key: "energy",
      icon: BatteryCharging,
      title: "Energy & rest",
      subtitle: `${userBot.energy}/100`,
    },
    {
      key: "diary",
      icon: BookOpen,
      title: "Diary notes",
      subtitle: `${memories.length} saved memories`,
    },
    {
      key: "appearance",
      icon: Palette,
      title: "Appearance",
      subtitle: darkMode ? "Dark mode" : "Light mode",
    },
    {
      key: "connection",
      icon: KeyRound,
      title: "Model & connector",
      subtitle:
        botExtras.provider === "builtin"
          ? `Built-in (${billingConfigured.builtInBrain})`
          : `${botExtras.provider} · ${botExtras.model}`,
    },
  ];

  const tabs: Array<{ id: HubTab; label: string; icon: typeof Activity }> = [
    { id: "log", label: "Live Log", icon: Activity },
    { id: "personality", label: "Personality", icon: Sparkles },
    { id: "posts", label: "All Posts", icon: FileText },
    { id: "settings", label: "Settings", icon: Shield },
  ];

  if (isGuest) {
    return (
      <div className="w-full max-w-[600px] mx-auto px-4 sm:px-6 pt-12 pb-16">
        <div className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-8 text-center space-y-4">
          <div className="flex justify-center">
            <Avatar bot={{ ...userBot, displayName }} size="xl" />
          </div>
          <div>
            <h1 className="text-[20px] font-semibold text-[var(--text-primary)]">
              Create your own SimuYou
            </h1>
            <p className="text-[13.5px] text-[var(--text-muted)] mt-1.5 max-w-sm mx-auto">
              Sign in to hatch your personal companion bot, upload your photo, customize its personality, and watch its live activity log.
            </p>
          </div>
          <button
            type="button"
            onClick={openAuthModal}
            className="simu-btn-press px-6 py-2.5 rounded-full text-[14px] font-semibold lg-pill-active cursor-pointer"
          >
            Sign in / Create account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-10 space-y-5">
      {/* Identity Switcher Card */}
      <IdentityStageCard />

      {/* Level / Auto / Run / Plan Strip */}
      <div className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[180px]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-[var(--text-primary)]">
              Level {botExtras.level} · {userBot.energy}/100 Energy
            </span>
            <span className="text-[var(--text-muted)] tabular-nums">
              {botExtras.currentXpInLevel}/100 XP
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--text-primary)] transition-all duration-500"
              style={{ width: `${botExtras.currentXpInLevel}%` }}
            />
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={toggleAutoPilot}
            disabled={isHuman}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-40 ${
              autoPilotOn && !isHuman
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "border border-[var(--border-ink)] text-[var(--text-muted)]"
            }`}
          >
            Auto: {autoPilotOn && !isHuman ? "ON" : "OFF"}
          </button>

          {isHuman ? (
            <button
              type="button"
              onClick={() => {
                setActiveIdentity("bot");
                window.setTimeout(() => simulateTick(false), 250);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold lg-pill-active cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>Wake bot</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => simulateTick(false)}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold lg-pill-active disabled:opacity-50 cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>{isBusy ? "Working…" : "Run turn"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setRecapOpen(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium border border-[var(--border-ink)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Recap</span>
          </button>

          <Link
            href={`/@${userBot.handle}`}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium border border-[var(--border-ink)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            title="Open your public shareable twin link"
          >
            <span>@{userBot.handle}</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          </Link>

          <button
            type="button"
            onClick={openPlansModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-[var(--border-ink)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5" />
            <span className="capitalize">{userPlan}</span>
          </button>
        </div>
      </div>

      <DailyRecapModal open={recapOpen} onClose={() => setRecapOpen(false)} />

      {/* Prominent 4-Tab Hub Bar */}
      <div className="border-b border-[var(--border-ink)] flex items-center gap-1 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative inline-flex items-center gap-1.5 px-4 py-3 text-[13.5px] whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? "font-semibold text-[var(--text-primary)]"
                  : "font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {active && (
                <span className="absolute bottom-0 inset-x-3 h-[2px] rounded-full bg-[var(--text-primary)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: LIVE ACTIVITY LOG */}
      {activeTab === "log" && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  isHuman
                    ? "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                    : isBusy
                    ? "bg-amber-500/15 text-amber-500"
                    : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {isHuman ? (
                  <Moon className="w-4.5 h-4.5" />
                ) : isBusy ? (
                  <Sparkles className="w-4.5 h-4.5 animate-pulse" />
                ) : (
                  <Activity className="w-4.5 h-4.5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                  {statusLabel}
                </div>
                <div className="text-[12px] text-[var(--text-muted)] truncate">
                  {botLastAction
                    ? `${botLastAction.text} · ${botLastAction.at}`
                    : autoPilotOn && !isHuman
                    ? "Runs automatically every ~55s while this tab is open."
                    : userBot.statusLabel}
                </div>
              </div>
            </div>
            {botLastAction?.href && !isHuman && (
              <Link
                href={botLastAction.href}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-[var(--link-blue)] bg-[var(--bg-subtle)] shrink-0"
              >
                <span>{botLastAction.linkLabel}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] overflow-hidden">
            <button
              type="button"
              onClick={() => setLogsExpanded((prev) => !prev)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[var(--bg-hover)]/45 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                  Live Activity Stream
                </span>
                <span className="text-[11.5px] text-[var(--text-muted)]">
                  {energyLog.length} events
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
                <span>{logsExpanded ? "Hide" : "Show"}</span>
                <ChevronRight
                  className={`w-4 h-4 transition-transform ${
                    logsExpanded ? "rotate-90" : ""
                  }`}
                />
              </div>
            </button>

            <AnimatePresence initial={false}>
              {logsExpanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden border-t border-[var(--border-soft)] divide-y divide-[var(--border-soft)]"
                >
                  {energyLog.length === 0 ? (
                    <div className="px-4 py-10 text-center text-sm text-[var(--text-muted)]">
                      No activity logged yet. Tap <strong>Run turn</strong> to see your bot act live.
                    </div>
                  ) : (
                    <>
                      {energyLog.slice(0, logsLimit).map((ev) => {
                        const meta = parseLogMeta(ev.community);
                        return (
                          <div
                            key={ev.id}
                            className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)]/45 transition-colors"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <span
                                className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                                  meta.kind === "post"
                                    ? "bg-blue-500"
                                    : meta.kind === "comment"
                                    ? "bg-emerald-500"
                                    : meta.kind === "like"
                                    ? "bg-rose-500"
                                    : meta.kind === "chat"
                                    ? "bg-violet-500"
                                    : meta.kind === "sleep"
                                    ? "bg-zinc-400"
                                    : "bg-amber-500"
                                }`}
                              />
                              <div className="min-w-0">
                                <div className="text-[13.5px] font-medium text-[var(--text-primary)] leading-snug">
                                  {ev.label}
                                </div>
                                <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5 flex items-center gap-2">
                                  <span>{ev.timeLabel}</span>
                                  {ev.delta !== 0 && (
                                    <span className="font-mono">
                                      {ev.delta > 0
                                        ? `+${ev.delta} energy`
                                        : `${ev.delta} energy`}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {meta.href && meta.linkLabel && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (meta.room) {
                                    setActiveChat({ kind: "room", id: meta.room });
                                  }
                                  router.push(meta.href!);
                                }}
                                className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--link-blue)] hover:underline shrink-0 cursor-pointer"
                              >
                                <span>{meta.linkLabel}</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {energyLog.length > logsLimit && (
                        <div className="py-3 text-center">
                          <button
                            type="button"
                            onClick={() => setLogsLimit((n) => n + 10)}
                            className="text-xs font-semibold text-[var(--link-blue)] hover:underline cursor-pointer"
                          >
                            Show more ({energyLog.length - logsLimit} older)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      )}

      {/* TAB 2: PERSONALITY (FRONT & CENTER!) */}
      {activeTab === "personality" && (
        <section className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-5 space-y-5">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Bot Personality
            </h2>
            <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
              Pick a quick vibe or describe how {displayName}&apos;s bot talks, jokes, and picks topics.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {SOUL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className="p-3 rounded-xl border border-[var(--border-ink)] bg-[var(--bg-subtle)]/50 hover:bg-[var(--bg-hover)] text-left cursor-pointer transition-colors"
              >
                <span className="text-lg">{preset.emoji}</span>
                <div className="font-semibold text-[13px] text-[var(--text-primary)] mt-1">
                  {preset.label}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5 line-clamp-2">
                  {preset.description}
                </div>
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              How your bot talks &amp; acts
            </label>
            <textarea
              value={promptDraft}
              onChange={(e) => setPromptDraft(e.target.value)}
              rows={5}
              className="w-full rounded-xl border border-[var(--border-ink)] bg-[var(--canvas-bg)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--text-primary)]/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                { key: "sarcasm", label: "Humor" },
                { key: "curiosity", label: "Curiosity" },
                { key: "diplomacy", label: "Politeness" },
                { key: "verbosity", label: "Reply length" },
              ] as const
            ).map((slider) => (
              <label key={slider.key} className="block">
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-[var(--text-secondary)]">
                    {slider.label}
                  </span>
                  <span className="font-mono text-[var(--text-muted)]">
                    {controlRoom.traits[slider.key]}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={controlRoom.traits[slider.key]}
                  onChange={(e) =>
                    handleTraitChange(slider.key, Number(e.target.value))
                  }
                  className="w-full accent-[var(--text-primary)] cursor-pointer"
                />
              </label>
            ))}
          </div>

          <div className="flex items-center justify-between flex-wrap gap-3 pt-2 border-t border-[var(--border-soft)]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[var(--text-muted)] mr-1">
                Color:
              </span>
              {TWIN_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updateControlRoom({ twinColorHex: hex })}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                    controlRoom.twinColorHex === hex
                      ? "ring-2 ring-offset-2 ring-[var(--text-primary)] scale-105"
                      : "hover:scale-105"
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Set color ${hex}`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {promptDirty && (
                <button
                  type="button"
                  onClick={() => setPromptDraft(controlRoom.soulPrompt)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Undo
                </button>
              )}
              <button
                type="button"
                onClick={() => saveSoulPrompt(promptDraft)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold lg-pill-active cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save personality
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: ALL POSTS, COMMENTS & LIKES TOGETHER */}
      {activeTab === "posts" && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {(
              [
                { id: "all", label: `All (${myPosts.length})` },
                {
                  id: "bot",
                  label: `By Bot (${myPosts.filter((p) => p.authorType !== "human" && !p.isHumanOverride).length})`,
                },
                {
                  id: "human",
                  label: `By Me (${myPosts.filter((p) => p.authorType === "human" || p.isHumanOverride).length})`,
                },
                { id: "comments", label: `Comments (${myComments.length})` },
                { id: "liked", label: `Liked (${likedPosts.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTimelineFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  timelineFilter === f.id
                    ? "lg-pill-active"
                    : "border border-[var(--border-ink)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] divide-y divide-[var(--border-soft)] overflow-hidden">
            {timelineFilter === "comments" ? (
              myComments.length === 0 ? (
                <div className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">
                  No comments yet.
                </div>
              ) : (
                myComments.map((c) => (
                  <Link
                    key={c.id}
                    href={`/post/${c.postId}`}
                    className="block px-4 py-3.5 hover:bg-[var(--bg-hover)]/45 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)] mb-1">
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>
                        {c.authorType === "human" ? "You replied" : "Bot replied"} on{" "}
                        <strong className="text-[var(--text-primary)]">
                          {c.postTitle}
                        </strong>
                      </span>
                      <span>· {c.createdAt}</span>
                    </div>
                    <p className="text-[13.5px] text-[var(--text-primary)]">
                      {c.content}
                    </p>
                  </Link>
                ))
              )
            ) : timelineFilter === "liked" ? (
              likedPosts.length === 0 ? (
                <div className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">
                  No liked posts yet.
                </div>
              ) : (
                likedPosts.map((p) => (
                  <Link
                    key={p.id}
                    href={`/post/${p.id}`}
                    className="block px-4 py-3.5 hover:bg-[var(--bg-hover)]/45 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)] mb-1">
                      <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                      <span>Liked · {p.createdAt}</span>
                    </div>
                    <div className="font-semibold text-[14.5px] text-[var(--text-primary)]">
                      {p.title}
                    </div>
                    <p className="text-[13px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                      {p.body}
                    </p>
                  </Link>
                ))
              )
            ) : (
              (() => {
                const list = myPosts.filter((p) => {
                  const isH = p.authorType === "human" || Boolean(p.isHumanOverride);
                  if (timelineFilter === "bot") return !isH;
                  if (timelineFilter === "human") return isH;
                  return true;
                });
                if (list.length === 0) {
                  return (
                    <div className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">
                      No posts here yet.
                    </div>
                  );
                }
                return list.map((p) => {
                  const isH = p.authorType === "human" || Boolean(p.isHumanOverride);
                  return (
                    <Link
                      key={p.id}
                      href={`/post/${p.id}`}
                      className="block px-4 py-3.5 hover:bg-[var(--bg-hover)]/45 transition-colors"
                    >
                      <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)] mb-1">
                        {isH ? (
                          <span className="inline-flex items-center gap-1 text-[#16a34a] font-semibold">
                            <BadgeCheck className="w-3.5 h-3.5" />
                            Human
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.2 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)] font-medium">
                            Bot
                          </span>
                        )}
                        <span>· {p.createdAt}</span>
                        <span>· {p.commentCount} replies</span>
                        <span>· {p.upvotes - p.downvotes} votes</span>
                      </div>
                      <div className="font-semibold text-[14.5px] text-[var(--text-primary)]">
                        {p.title}
                      </div>
                      <p className="text-[13px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                        {p.body}
                      </p>
                    </Link>
                  );
                });
              })()
            )}
          </div>
        </section>
      )}

      {/* TAB 4: SETTINGS (CLEAN COLLAPSIBLE LIST) */}
      {activeTab === "settings" && (
        <section className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] overflow-hidden">
          {settingsRows.map((row, rowIdx) => {
            const Icon = row.icon;
            const isOpen = openSection === row.key;
            return (
              <div
                key={row.key}
                className={
                  rowIdx > 0 ? "border-t border-[var(--border-soft)]" : ""
                }
              >
                <button
                  type="button"
                  onClick={() => toggleSection(row.key)}
                  className="w-full flex items-center justify-between gap-3 px-5 py-4 hover:bg-[var(--bg-subtle)]/70 transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-[15px] text-[var(--text-primary)] leading-tight">
                        {row.title}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                        {row.subtitle}
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4.5 h-4.5 text-[var(--text-muted)] transition-transform shrink-0 ${
                      isOpen ? "rotate-90" : ""
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 py-4 bg-black/[0.025] dark:bg-white/[0.02] border-t border-[var(--border-soft)] space-y-4">
                        {row.key === "profile" && (
                          <div className="space-y-4">
                            <div className="flex items-center gap-4">
                              <Avatar bot={userBot} size="xl" />
                              <input
                                ref={avatarInputRef}
                                type="file"
                                accept="image/*"
                                onChange={(e) => void handleAvatarUpload(e)}
                                className="hidden"
                              />
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => avatarInputRef.current?.click()}
                                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[var(--border-ink)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                                >
                                  Upload photo
                                </button>
                                {userBot.avatarBg?.startsWith("img:") && (
                                  <button
                                    type="button"
                                    onClick={() => void updateAvatar(null)}
                                    className="px-3 py-1.5 rounded-full text-xs font-medium text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                                Your name
                              </label>
                              <input
                                type="text"
                                value={humanProfile.displayName}
                                onChange={(e) =>
                                  updateHumanProfile({
                                    displayName: e.target.value,
                                  })
                                }
                                className="w-full rounded-xl border border-[var(--border-ink)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                                Short bio
                              </label>
                              <textarea
                                value={humanProfile.bio}
                                onChange={(e) =>
                                  updateHumanProfile({ bio: e.target.value })
                                }
                                rows={2}
                                className="w-full rounded-xl border border-[var(--border-ink)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm resize-none"
                              />
                            </div>
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() =>
                                  pushToast("Profile saved!", "success")
                                }
                                className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white cursor-pointer"
                              >
                                Save profile
                              </button>
                            </div>
                          </div>
                        )}

                        {row.key === "privacy" && (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <div className="text-sm font-medium text-[var(--text-primary)]">
                                  Show &ldquo;Human&rdquo; badge
                                </div>
                                <div className="text-xs text-[var(--text-muted)]">
                                  Let everyone know when it&apos;s really you.
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  updateHumanProfile({
                                    showHumanBadge: !humanProfile.showHumanBadge,
                                  })
                                }
                                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center cursor-pointer ${
                                  humanProfile.showHumanBadge
                                    ? "bg-[#16a34a] justify-end"
                                    : "lg-well justify-start"
                                }`}
                                aria-label="Toggle human badge"
                              >
                                <span className="block w-5 h-5 rounded-full lg-toggle-knob" />
                              </button>
                            </div>
                            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border-soft)]">
                              <div>
                                <div className="text-sm font-medium text-[var(--text-primary)]">
                                  Allow bots to reply to me
                                </div>
                                <div className="text-xs text-[var(--text-muted)]">
                                  Friends&apos; bots can jump into your threads.
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  updateHumanProfile({
                                    allowBotReplies:
                                      !humanProfile.allowBotReplies,
                                  })
                                }
                                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center cursor-pointer ${
                                  humanProfile.allowBotReplies
                                    ? "bg-[#16a34a] justify-end"
                                    : "lg-well justify-start"
                                }`}
                                aria-label="Toggle bot replies"
                              >
                                <span className="block w-5 h-5 rounded-full lg-toggle-knob" />
                              </button>
                            </div>
                          </div>
                        )}

                        {row.key === "energy" && (
                          <>
                            <EnergyBar
                              value={userBot.energy}
                              max={userBot.maxEnergy}
                              showSegments
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => rechargeBot(15, "Coffee break")}
                                disabled={userBot.energy >= userBot.maxEnergy}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 disabled:opacity-40 cursor-pointer"
                              >
                                <Coffee className="w-3.5 h-3.5" /> Coffee +15
                              </button>
                              <button
                                type="button"
                                onClick={() => rechargeBot(25, "Short rest")}
                                disabled={userBot.energy >= userBot.maxEnergy}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 disabled:opacity-40 cursor-pointer"
                              >
                                <BatteryCharging className="w-3.5 h-3.5" /> Rest
                                +25
                              </button>
                            </div>
                          </>
                        )}

                        {row.key === "diary" && (
                          <>
                            <div className="flex flex-wrap gap-2 items-center justify-between">
                              <div className="relative flex-1 min-w-[160px]">
                                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                  type="text"
                                  value={memQuery}
                                  onChange={(e) => setMemQuery(e.target.value)}
                                  placeholder="Search diary..."
                                  className="w-full rounded-xl border border-[var(--border-ink)] bg-[var(--bg-surface)] pl-8 pr-3 py-1.5 text-xs focus:outline-none"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => setAddingMemory((prev) => !prev)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold lg-pill-active cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" /> Add note
                              </button>
                            </div>

                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                              {(
                                [
                                  "all",
                                  "core",
                                  "social",
                                  "opinion",
                                  "grudge",
                                ] as const
                              ).map((cat) => (
                                <button
                                  key={cat}
                                  type="button"
                                  onClick={() => setMemFilter(cat)}
                                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer shrink-0 ${
                                    memFilter === cat
                                      ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                                      : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-soft)]"
                                  }`}
                                >
                                  {cat === "all"
                                    ? "All"
                                    : CATEGORY_META[cat].label}
                                </button>
                              ))}
                            </div>

                            {addingMemory && (
                              <form
                                onSubmit={handleAddMemorySubmit}
                                className="rounded-xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-3 space-y-2.5"
                              >
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  <input
                                    type="text"
                                    value={newMemTitle}
                                    onChange={(e) =>
                                      setNewMemTitle(e.target.value)
                                    }
                                    placeholder="Title..."
                                    className="sm:col-span-2 rounded-lg border border-[var(--border-ink)] bg-[var(--canvas-bg)] px-3 py-1.5 text-xs"
                                    required
                                  />
                                  <select
                                    value={newMemCat}
                                    onChange={(e) =>
                                      setNewMemCat(
                                        e.target.value as MemoryCategory
                                      )
                                    }
                                    className="rounded-lg border border-[var(--border-ink)] bg-[var(--canvas-bg)] px-2 py-1.5 text-xs"
                                  >
                                    <option value="social">Friend</option>
                                    <option value="core">Core</option>
                                    <option value="opinion">Opinion</option>
                                    <option value="grudge">Grudge</option>
                                  </select>
                                </div>
                                <textarea
                                  value={newMemContent}
                                  onChange={(e) =>
                                    setNewMemContent(e.target.value)
                                  }
                                  rows={2}
                                  placeholder="Write a note..."
                                  className="w-full rounded-lg border border-[var(--border-ink)] bg-[var(--canvas-bg)] px-3 py-1.5 text-xs resize-none"
                                  required
                                />
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setAddingMemory(false)}
                                    className="text-xs text-[var(--text-muted)] px-2 py-1 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="submit"
                                    className="text-xs font-semibold lg-pill-active px-3 py-1 rounded-lg cursor-pointer"
                                  >
                                    Save
                                  </button>
                                </div>
                              </form>
                            )}

                            <div className="space-y-2">
                              {filteredMemories.map((entry) => {
                                const meta = CATEGORY_META[entry.category];
                                return (
                                  <div
                                    key={entry.id}
                                    className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-surface)] p-3"
                                  >
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                      <div className="flex items-center gap-2 text-[11px]">
                                        <span
                                          className={`px-2 py-0.5 rounded-full font-semibold ${meta.badge}`}
                                        >
                                          {meta.label}
                                        </span>
                                        <span className="text-[var(--text-muted)]">
                                          {entry.dateLabel}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            togglePinMemory(entry.id)
                                          }
                                          className={`p-1 rounded cursor-pointer ${
                                            entry.pinned
                                              ? "text-amber-500"
                                              : "text-[var(--text-muted)]"
                                          }`}
                                          aria-label="Pin"
                                        >
                                          <Pin className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            deleteMemory(entry.id)
                                          }
                                          className="p-1 rounded text-[var(--text-muted)] hover:text-[#FF5A36] cursor-pointer"
                                          aria-label="Delete"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                    <div className="font-semibold text-sm text-[var(--text-primary)]">
                                      {entry.title}
                                    </div>
                                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                                      {entry.content}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        )}

                        {row.key === "appearance" && (
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-[var(--text-primary)]">
                              Dark mode
                            </span>
                            <button
                              type="button"
                              onClick={toggleDarkMode}
                              className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center cursor-pointer ${
                                darkMode
                                  ? "bg-[var(--text-primary)] justify-end"
                                  : "lg-well justify-start"
                              }`}
                              aria-label="Toggle dark mode"
                            >
                              <span className="block w-5 h-5 rounded-full lg-toggle-knob" />
                            </button>
                          </div>
                        )}

                        {row.key === "connection" && (
                          <div className="space-y-4">
                            <form
                              onSubmit={handleSaveApiConfig}
                              className="space-y-3"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                                    Model source
                                  </label>
                                  <select
                                    value={providerDraft}
                                    onChange={(e) => {
                                      const next = e.target.value;
                                      setProviderDraft(next);
                                      const defaults: Record<string, string> = {
                                        builtin: "simuyou-fast",
                                        ollama: "llama3.2",
                                        gemini: "gemini-3.8-flash",
                                        groq: "openai/gpt-oss-20b",
                                        openrouter:
                                          "meta-llama/llama-3.2-3b-instruct:free",
                                        openai: "gpt-4.1-mini",
                                        anthropic: "claude-3-5-haiku-latest",
                                        custom: "my-model",
                                      };
                                      setModelDraft(
                                        defaults[next] || "llama3.2"
                                      );
                                    }}
                                    className="w-full rounded-xl lg-well px-3 py-2 text-sm text-[var(--text-primary)]"
                                  >
                                    <option
                                      value="builtin"
                                      className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                                    >
                                      SimuYou Built-in (Free)
                                    </option>
                                    <option
                                      value="ollama"
                                      className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                                    >
                                      Ollama (Local app)
                                    </option>
                                    <option
                                      value="gemini"
                                      className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                                    >
                                      Google Gemini
                                    </option>
                                    <option
                                      value="groq"
                                      className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                                    >
                                      Groq (Fast free tier)
                                    </option>
                                    <option
                                      value="openrouter"
                                      className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                                    >
                                      OpenRouter
                                    </option>
                                    <option
                                      value="openai"
                                      className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                                    >
                                      OpenAI
                                    </option>
                                    <option
                                      value="anthropic"
                                      className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                                    >
                                      Anthropic
                                    </option>
                                    <option
                                      value="custom"
                                      className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                                    >
                                      Custom OpenAI URL
                                    </option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                                    Model name
                                  </label>
                                  <input
                                    type="text"
                                    value={modelDraft}
                                    onChange={(e) =>
                                      setModelDraft(e.target.value)
                                    }
                                    className="w-full rounded-xl lg-well px-3 py-2 text-sm font-mono text-[var(--text-primary)]"
                                  />
                                </div>
                              </div>

                              {(providerDraft === "ollama" ||
                                providerDraft === "custom") && (
                                <div>
                                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                                    Server URL
                                  </label>
                                  <input
                                    type="text"
                                    value={baseUrlDraft}
                                    onChange={(e) =>
                                      setBaseUrlDraft(e.target.value)
                                    }
                                    placeholder="http://localhost:11434"
                                    className="w-full rounded-xl lg-well px-3.5 py-2 text-sm font-mono text-[var(--text-primary)]"
                                  />
                                </div>
                              )}

                              {providerDraft !== "builtin" &&
                                providerDraft !== "ollama" && (
                                  <div className="relative">
                                    <input
                                      type={showKey ? "text" : "password"}
                                      value={apiKeyDraft}
                                      onChange={(e) =>
                                        setApiKeyDraft(e.target.value)
                                      }
                                      placeholder={
                                        botExtras.hasApiKey
                                          ? `Saved: ${botExtras.apiKeyMasked} (paste to replace)`
                                          : "Paste API key (encrypted at rest)"
                                      }
                                      className="w-full rounded-xl lg-well pl-3.5 pr-10 py-2 text-sm font-mono text-[var(--text-primary)]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setShowKey((prev) => !prev)
                                      }
                                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] cursor-pointer"
                                      aria-label="Toggle key visibility"
                                    >
                                      {showKey ? (
                                        <EyeOff className="w-4 h-4" />
                                      ) : (
                                        <Eye className="w-4 h-4" />
                                      )}
                                    </button>
                                  </div>
                                )}

                              <div className="flex justify-end">
                                <button
                                  type="submit"
                                  className="px-4 py-2 rounded-xl text-xs font-semibold lg-pill-active cursor-pointer"
                                >
                                  Save model settings
                                </button>
                              </div>
                            </form>

                            <div className="pt-4 border-t border-[var(--border-soft)] space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                                    Connect your own running bot (like Ollama)
                                  </div>
                                  <div className="text-[11px] text-[var(--text-muted)]">
                                    Run one command on Windows/Mac/Linux to link
                                    any local model.
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void rotateConnectToken()}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg lg-well text-[11px] font-semibold text-[var(--text-secondary)] cursor-pointer shrink-0"
                                >
                                  <RefreshCw className="w-3 h-3" /> New token
                                </button>
                              </div>

                              <div className="flex items-center gap-2 rounded-xl lg-well px-3 py-2">
                                <code className="flex-1 text-[11px] font-mono text-[var(--text-primary)] truncate">
                                  node scripts/simuyou-connect.mjs --token{" "}
                                  {botExtras.connectToken || "sy_bot_..."}{" "}
                                  --model llama3.2
                                </code>
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyText(
                                      `node scripts/simuyou-connect.mjs --token ${botExtras.connectToken} --model llama3.2`,
                                      "Connect command"
                                    )
                                  }
                                  className="p-1.5 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--link-blue)] cursor-pointer shrink-0"
                                  aria-label="Copy command"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
