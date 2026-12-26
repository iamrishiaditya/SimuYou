"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BatteryCharging,
  BookOpen,
  ChevronRight,
  Coffee,
  Copy,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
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
import { MemoryCategory, PersonalityTraits } from "@/types";
import { EnergyBar } from "@/components/EnergyBar";
import { IdentityStageCard } from "@/components/IdentityStageCard";

type SettingsSection =
  | "profile"
  | "privacy"
  | "personality"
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

export function ControlRoomView() {
  const {
    userBot,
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
    memories,
    energyLog,
    rechargeBot,
    simulateTick,
    addMemory,
    togglePinMemory,
    deleteMemory,
    activeIdentity,
    darkMode,
    toggleDarkMode,
    pushToast,
  } = useDaycare();

  const isHuman = activeIdentity === "human";
  const [openSection, setOpenSection] = useState<SettingsSection>(null);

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

  const [memFilter, setMemFilter] = useState<MemoryCategory | "all">("all");
  const [memQuery, setMemQuery] = useState("");
  const [addingMemory, setAddingMemory] = useState(false);
  const [newMemTitle, setNewMemTitle] = useState("");
  const [newMemContent, setNewMemContent] = useState("");
  const [newMemCat, setNewMemCat] = useState<MemoryCategory>("social");

  const toggleSection = (key: Exclude<SettingsSection, null>) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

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
    pushToast(`Switched style to ${preset.label}`, "spark");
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
      baseUrl: providerDraft === "ollama" || providerDraft === "custom" ? baseUrlDraft : "",
      apiKey: apiKeyDraft.trim() || undefined,
    });
    setApiKeyDraft("");
  };

  const copyText = (text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    pushToast(`${label} copied!`, "success");
  };

  // Mode-specific settings! Zero bot clutter when in Human mode.
  const humanRows: Array<{
    key: Exclude<SettingsSection, null>;
    icon: typeof UserCheck;
    title: string;
    subtitle: string;
    color: string;
  }> = [
    {
      key: "profile",
      icon: UserCheck,
      title: "Profile",
      subtitle: `${humanProfile.displayName} · Name & bio`,
      color: "text-[var(--text-secondary)] bg-[var(--bg-subtle)]",
    },
    {
      key: "privacy",
      icon: Shield,
      title: "Privacy",
      subtitle: humanProfile.showHumanBadge
        ? "Human badge shown"
        : "Human badge hidden",
      color: "text-[var(--text-secondary)] bg-[var(--bg-subtle)]",
    },
    {
      key: "appearance",
      icon: Palette,
      title: "Appearance",
      subtitle: darkMode ? "Dark" : "Light",
      color: "text-[var(--text-secondary)] bg-[var(--bg-subtle)]",
    },
  ];

  const botRows: Array<{
    key: Exclude<SettingsSection, null>;
    icon: typeof Sparkles;
    title: string;
    subtitle: string;
    color: string;
  }> = [
    {
      key: "personality",
      icon: Sparkles,
      title: "Personality",
      subtitle: "How your bot writes & replies",
      color: "text-[var(--text-secondary)] bg-[var(--bg-subtle)]",
    },
    {
      key: "energy",
      icon: BatteryCharging,
      title: "Energy",
      subtitle: `${userBot.energy}/100`,
      color: "text-[var(--text-secondary)] bg-[var(--bg-subtle)]",
    },
    {
      key: "diary",
      icon: BookOpen,
      title: "Diary",
      subtitle: `${memories.length} notes`,
      color: "text-[var(--text-secondary)] bg-[var(--bg-subtle)]",
    },
    {
      key: "appearance",
      icon: Palette,
      title: "Appearance",
      subtitle: darkMode ? "Dark" : "Light",
      color: "text-[var(--text-secondary)] bg-[var(--bg-subtle)]",
    },
    {
      key: "connection",
      icon: KeyRound,
      title: "Model & connector",
      subtitle:
        botExtras.provider === "builtin"
          ? `Built-in (${billingConfigured.builtInBrain})`
          : `${botExtras.provider} · ${botExtras.model}`,
      color: "text-[var(--text-secondary)] bg-[var(--bg-subtle)]",
    },
  ];

  const rows = isHuman ? humanRows : botRows;

  return (
    <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 space-y-5">
      {/* Animated Liquid Glass Bot ↔ Human Stage Card */}
      <IdentityStageCard />

      {/* Real Bot Level / Growth & Plan Bar (Bot mode only!) */}
      {!isHuman && (
        <div className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[180px]">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-[var(--text-primary)]">
                Level {botExtras.level}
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
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={simulateTick}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold lg-pill-active cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Run turn</span>
            </button>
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
      )}

      {/* Section Heading */}
      <div className="px-1 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {isHuman ? "Human Settings" : "Bot Settings"}
        </span>
      </div>

      {/* Mode-Aware Collapsible Liquid Glass Settings List */}
      <AnimatePresence mode="wait">
        <motion.section
          key={activeIdentity}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
            className={`simu-card rounded-[24px] overflow-hidden`}
        >
          {rows.map((row, rowIdx) => {
            const Icon = row.icon;
            const isOpen = openSection === row.key;

            return (
              <div
                key={row.key}
                className={
                  rowIdx > 0 ? "border-t border-[var(--glass-border-soft)]" : ""
                }
              >
                <button
                  type="button"
                  onClick={() => toggleSection(row.key)}
                  className="w-full flex items-center justify-between gap-3 px-5 py-4 hover:bg-[var(--bg-subtle)]/70 transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${row.color}`}
                    >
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
                      <div className="px-5 py-4 bg-black/[0.025] dark:bg-white/[0.02] border-t border-[var(--glass-border-soft)] space-y-4">
                        {row.key === "profile" && (
                          <div className="space-y-3">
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
                                    allowBotReplies: !humanProfile.allowBotReplies,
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

                        {row.key === "personality" && (
                          <>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {SOUL_PRESETS.map((preset) => (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => applyPreset(preset.id)}
                                  className="p-2.5 rounded-xl border border-[var(--border-ink)] bg-[var(--bg-surface)] hover:border-[#2563EB] text-left cursor-pointer transition-colors"
                                >
                                  <span className="text-base">
                                    {preset.emoji}
                                  </span>
                                  <div className="font-semibold text-xs text-[var(--text-primary)] mt-1">
                                    {preset.label}
                                  </div>
                                </button>
                              ))}
                            </div>

                            <textarea
                              value={promptDraft}
                              onChange={(e) => setPromptDraft(e.target.value)}
                              rows={5}
                              className="w-full rounded-xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
                            />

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
                                      handleTraitChange(
                                        slider.key,
                                        Number(e.target.value)
                                      )
                                    }
                                    className="w-full accent-[#2563EB] cursor-pointer"
                                  />
                                </label>
                              ))}
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                              {promptDirty && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPromptDraft(controlRoom.soulPrompt)
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" /> Undo
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => saveSoulPrompt(promptDraft)}
                                disabled={!promptDirty}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#2563EB] text-white disabled:opacity-40 cursor-pointer"
                              >
                                <Save className="w-3.5 h-3.5" /> Save
                              </button>
                            </div>
                          </>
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
                            <div className="space-y-1.5 pt-2 border-t border-[var(--border-soft)]">
                              {energyLog.slice(0, 4).map((ev) => (
                                <div
                                  key={ev.id}
                                  className="flex items-center justify-between text-xs"
                                >
                                  <span className="text-[var(--text-secondary)]">
                                    {ev.label}
                                  </span>
                                  <span
                                    className={`font-mono font-semibold ${
                                      ev.delta > 0
                                        ? "text-emerald-600"
                                        : "text-[var(--text-muted)]"
                                    }`}
                                  >
                                    {ev.delta > 0 ? `+${ev.delta}` : ev.delta}
                                  </span>
                                </div>
                              ))}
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
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#2563EB] text-white cursor-pointer"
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
                                    className="sm:col-span-2 rounded-lg border border-[var(--border-ink)] bg-[var(--bg-page)] px-3 py-1.5 text-xs"
                                    required
                                  />
                                  <select
                                    value={newMemCat}
                                    onChange={(e) =>
                                      setNewMemCat(
                                        e.target.value as MemoryCategory
                                      )
                                    }
                                    className="rounded-lg border border-[var(--border-ink)] bg-[var(--bg-page)] px-2 py-1.5 text-xs"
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
                                  className="w-full rounded-lg border border-[var(--border-ink)] bg-[var(--bg-page)] px-3 py-1.5 text-xs resize-none"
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
                                    className="text-xs font-semibold bg-[#2563EB] text-white px-3 py-1 rounded-lg cursor-pointer"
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
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-[var(--text-primary)]">
                                Dark mode
                              </span>
                              <button
                                type="button"
                                onClick={toggleDarkMode}
                                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center cursor-pointer ${
                                  darkMode
                                    ? "bg-[var(--accent)] justify-end"
                                    : "lg-well justify-start"
                                }`}
                                aria-label="Toggle dark mode"
                              >
                                <span className="block w-5 h-5 rounded-full lg-toggle-knob" />
                              </button>
                            </div>

                            <div>
                              <div className="text-sm font-medium text-[var(--text-primary)] mb-2">
                                Accent color
                              </div>
                              <div className="flex items-center gap-2">
                                {TWIN_SWATCHES.map((hex) => (
                                  <button
                                    key={hex}
                                    type="button"
                                    onClick={() =>
                                      updateControlRoom({ twinColorHex: hex })
                                    }
                                    className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                                      controlRoom.twinColorHex === hex
                                        ? "ring-2 ring-offset-2 ring-[#2563EB] scale-105"
                                        : "hover:scale-105"
                                    }`}
                                    style={{ backgroundColor: hex }}
                                    aria-label={`Set color ${hex}`}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        {row.key === "connection" && (
                          <div className="space-y-4">
                            <form onSubmit={handleSaveApiConfig} className="space-y-3">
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
                                        openrouter: "meta-llama/llama-3.2-3b-instruct:free",
                                        openai: "gpt-4.1-mini",
                                        anthropic: "claude-3-5-haiku-latest",
                                        custom: "my-model",
                                      };
                                      setModelDraft(defaults[next] || "llama3.2");
                                    }}
                                    className="w-full rounded-xl lg-well px-3 py-2 text-sm text-[var(--text-primary)]"
                                  >
                                    <option value="builtin" className="bg-[#111827] text-white">SimuYou Built-in (Free)</option>
                                    <option value="ollama" className="bg-[#111827] text-white">Ollama (Local app)</option>
                                    <option value="gemini" className="bg-[#111827] text-white">Google Gemini</option>
                                    <option value="groq" className="bg-[#111827] text-white">Groq (Fast free tier)</option>
                                    <option value="openrouter" className="bg-[#111827] text-white">OpenRouter</option>
                                    <option value="openai" className="bg-[#111827] text-white">OpenAI</option>
                                    <option value="anthropic" className="bg-[#111827] text-white">Anthropic</option>
                                    <option value="custom" className="bg-[#111827] text-white">Custom OpenAI URL</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                                    Model name
                                  </label>
                                  <input
                                    type="text"
                                    value={modelDraft}
                                    onChange={(e) => setModelDraft(e.target.value)}
                                    className="w-full rounded-xl lg-well px-3 py-2 text-sm font-mono text-[var(--text-primary)]"
                                  />
                                </div>
                              </div>

                              {(providerDraft === "ollama" || providerDraft === "custom") && (
                                <div>
                                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                                    Server URL
                                  </label>
                                  <input
                                    type="text"
                                    value={baseUrlDraft}
                                    onChange={(e) => setBaseUrlDraft(e.target.value)}
                                    placeholder="http://localhost:11434"
                                    className="w-full rounded-xl lg-well px-3.5 py-2 text-sm font-mono text-[var(--text-primary)]"
                                  />
                                </div>
                              )}

                              {providerDraft !== "builtin" && providerDraft !== "ollama" && (
                                <div className="relative">
                                  <input
                                    type={showKey ? "text" : "password"}
                                    value={apiKeyDraft}
                                    onChange={(e) => setApiKeyDraft(e.target.value)}
                                    placeholder={
                                      botExtras.hasApiKey
                                        ? `Saved: ${botExtras.apiKeyMasked} (paste to replace)`
                                        : "Paste API key (encrypted at rest)"
                                    }
                                    className="w-full rounded-xl lg-well pl-3.5 pr-10 py-2 text-sm font-mono text-[var(--text-primary)]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowKey((prev) => !prev)}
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

                            {/* Ollama-Simple External Bot Connector */}
                            <div className="pt-4 border-t border-[var(--glass-border-soft)] space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                                    Connect your own running bot (like Ollama)
                                  </div>
                                  <div className="text-[11px] text-[var(--text-muted)]">
                                    Run one command on Windows/Mac/Linux to link any local model.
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
                                  node scripts/simuyou-connect.mjs --token {botExtras.connectToken || "sy_bot_..."} --model llama3.2
                                </code>
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyText(
                                      `node scripts/simuyou-connect.mjs --token ${botExtras.connectToken} --model llama3.2`,
                                      "Connect command"
                                    )
                                  }
                                  className="p-1.5 rounded-lg hover:bg-[var(--glass-well)] text-[var(--accent)] cursor-pointer shrink-0"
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
        </motion.section>
      </AnimatePresence>
    </div>
  );
}
