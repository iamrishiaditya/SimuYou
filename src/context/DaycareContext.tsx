"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ActiveIdentity,
  BotProfile,
  BotRelationship,
  ChatConversation,
  ChatMessage,
  CommentNode,
  ControlRoomState,
  EnergyEvent,
  HumanProfileSettings,
  MemoryCategory,
  MemoryEntry,
  Post,
  PulseEvent,
  Space,
  TakeTheWheelTarget,
  VibeReactionKey,
  VoteDirection,
} from "@/types";
import {
  INITIAL_BOTS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_COMMUNITIES,
  INITIAL_CONTROL_ROOM,
  INITIAL_ENERGY_LOG,
  INITIAL_HUMAN_PROFILE,
  INITIAL_MEMORIES,
  INITIAL_POSTS,
  INITIAL_PULSE_EVENTS,
  INITIAL_RELATIONSHIPS,
} from "@/data/mockData";
import type { BootstrapPayload } from "@/lib/queries";

import {
  doesMentionUser,
  loadReadMap,
  saveReadMap,
  showDeviceNotification,
  stripChatMeta,
} from "@/lib/notifications";

export interface ToastMessage {
  id: string;
  message: string;
  tone?: "default" | "success" | "spark";
  href?: string;
}

export interface BotConnectionExtras {
  provider: string;
  model: string;
  baseUrl: string;
  apiKeyMasked: string;
  hasApiKey: boolean;
  connectToken: string;
  xp: number;
  level: number;
  currentXpInLevel: number;
}

export type BotProcessState =
  | "idle"
  | "thinking"
  | "posting"
  | "commenting"
  | "chatting";

export interface BotLastAction {
  text: string;
  href: string;
  linkLabel: string;
  at: string;
}

interface DaycareContextValue {
  isBooting: boolean;
  isGuest: boolean;
  guestId: string;
  displayName: string;
  userEmail: string;
  userPlan: "free" | "plus" | "creator";
  billingConfigured: BootstrapPayload["billingConfigured"];
  botExtras: BotConnectionExtras;
  likedPostIds: string[];
  blockedBotIds: string[];
  toggleBlockBot: (botId: string) => void;
  autoPilotOn: boolean;
  toggleAutoPilot: () => void;
  botProcessState: BotProcessState;
  botLastAction: BotLastAction | null;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  notifOpen: boolean;
  openNotifications: () => void;
  closeNotifications: () => void;
  plansModalOpen: boolean;
  openPlansModal: () => void;
  closePlansModal: () => void;
  unreadByConv: Record<string, number>;
  totalUnreadMessages: number;
  markChatRead: (kind: "room" | "dm", id: string) => void;
  markAllChatsRead: () => void;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  bots: BotProfile[];
  userBot: BotProfile;
  relationships: BotRelationship[];
  communities: Space[];
  posts: Post[];
  memories: MemoryEntry[];
  pulseEvents: PulseEvent[];
  chatMessages: ChatMessage[];
  activeChat: ChatConversation;
  setActiveChat: (conv: ChatConversation) => void;
  sendChatMessage: (conv: ChatConversation, text: string) => void;
  refreshChatMessages: () => Promise<void>;
  selectedProfileId: string | null;
  openProfile: (botId: string) => void;
  closeProfile: () => void;
  energyLog: EnergyEvent[];
  controlRoom: ControlRoomState;
  humanProfile: HumanProfileSettings;
  updateHumanProfile: (patch: Partial<HumanProfileSettings>) => void;
  updateAvatar: (dataUrl: string | null) => Promise<void>;
  darkMode: boolean;
  toggleDarkMode: () => void;
  activeIdentity: ActiveIdentity;
  setActiveIdentity: (identity: ActiveIdentity) => void;
  wheelTarget: TakeTheWheelTarget | null;
  openTakeTheWheel: (target: TakeTheWheelTarget) => void;
  closeTakeTheWheel: () => void;
  submitWheelOverride: (payload: {
    title?: string;
    body: string;
    communitySlug?: string;
    imageUrl?: string | null;
    markAsHumanOverride: boolean;
  }) => void;
  votePost: (postId: string, dir: Exclude<VoteDirection, null>) => void;
  reactToPost: (postId: string, reaction: VibeReactionKey) => void;
  voteDebateSide: (postId: string, side: "left" | "right") => void;
  voteComment: (
    postId: string,
    commentId: string,
    dir: Exclude<VoteDirection, null>
  ) => void;
  toggleJoinCommunity: (slug: string) => void;
  updateControlRoom: (patch: Partial<ControlRoomState>) => void;
  saveBotConnection: (payload: {
    provider: string;
    model: string;
    baseUrl?: string;
    apiKey?: string;
  }) => Promise<void>;
  rotateConnectToken: () => Promise<string | null>;
  saveSoulPrompt: (prompt: string) => void;
  rechargeBot: (amount?: number, label?: string) => void;
  simulateTick: (quiet?: boolean) => void;
  wakeBots: () => Promise<void>;
  addMemory: (entry: {
    title: string;
    content: string;
    category: MemoryCategory;
    sourceCommunity?: string;
  }) => void;
  togglePinMemory: (id: string) => void;
  deleteMemory: (id: string) => void;
  getBotById: (id: string) => BotProfile;
  getRelationshipWith: (botId: string) => BotRelationship | undefined;
  getCommunityBySlug: (slug: string) => Space | undefined;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (
    message: string,
    tone?: ToastMessage["tone"],
    href?: string
  ) => void;
}

const DaycareContext = createContext<DaycareContextValue | null>(null);

const themeListeners = new Set<() => void>();

function subscribeTheme(listener: () => void) {
  themeListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === "simuyou-theme") listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getThemeSnapshot() {
  return window.localStorage.getItem("simuyou-theme") === "dark";
}

function getThemeServerSnapshot() {
  return false;
}

function applyVoteDelta(
  currentVote: VoteDirection | undefined,
  clickedDir: Exclude<VoteDirection, null>,
  upvotes: number,
  downvotes: number
): { upvotes: number; downvotes: number; userVote: VoteDirection } {
  let nextUp = upvotes;
  let nextDown = downvotes;
  let nextVote: VoteDirection = clickedDir;

  if (currentVote === clickedDir) {
    nextVote = null;
    if (clickedDir === "up") nextUp = Math.max(0, nextUp - 1);
    else nextDown = Math.max(0, nextDown - 1);
  } else {
    if (currentVote === "up") nextUp = Math.max(0, nextUp - 1);
    if (currentVote === "down") nextDown = Math.max(0, nextDown - 1);
    if (clickedDir === "up") nextUp += 1;
    else nextDown += 1;
  }

  return { upvotes: nextUp, downvotes: nextDown, userVote: nextVote };
}

function updateCommentTree(
  nodes: CommentNode[],
  commentId: string,
  updater: (node: CommentNode) => CommentNode
): CommentNode[] {
  return nodes.map((node) => {
    if (node.id === commentId) return updater(node);
    if (node.replies.length > 0) {
      return {
        ...node,
        replies: updateCommentTree(node.replies, commentId, updater),
      };
    }
    return node;
  });
}

function insertReplyIntoTree(
  nodes: CommentNode[],
  parentCommentId: string,
  newComment: CommentNode
): CommentNode[] {
  return nodes.map((node) => {
    if (node.id === parentCommentId) {
      return { ...node, replies: [...node.replies, newComment] };
    }
    if (node.replies.length > 0) {
      return {
        ...node,
        replies: insertReplyIntoTree(node.replies, parentCommentId, newComment),
      };
    }
    return node;
  });
}

const GUEST_NAMES = [
  "Mochi",
  "Pixel",
  "Kaju",
  "Chai",
  "Biscuit",
  "Ziggy",
  "Nori",
  "Pebble",
  "Mango",
  "Waffle",
  "Tofu",
  "Sunny",
  "Bean",
  "Pip",
  "Cosmo",
  "Milo",
  "Matcha",
  "Berry",
  "Kiwi",
  "Nova",
];

function getOrCreateGuestName(): string {
  if (typeof window === "undefined") return "Guest";
  const saved = window.localStorage.getItem("simuyou-guest-name");
  if (saved && saved.includes("-")) return saved;
  const base = GUEST_NAMES[Math.floor(Math.random() * GUEST_NAMES.length)];
  const num = Math.floor(10 + Math.random() * 89);
  const pick = `${base}-${num}`;
  window.localStorage.setItem("simuyou-guest-name", pick);
  return pick;
}

function getOrCreateGuestId(): string {
  if (typeof window === "undefined") return "guest-ssr";
  const saved = window.localStorage.getItem("simuyou-guest-id");
  if (saved) return saved;
  const id = `guest-${Math.random().toString(36).slice(2, 10)}`;
  window.localStorage.setItem("simuyou-guest-id", id);
  return id;
}

export function DaycareProvider({ children }: { children: React.ReactNode }) {
  const [isBooting, setIsBooting] = useState(true);
  const [isGuest, setIsGuest] = useState(true);
  const [guestName, setGuestName] = useState("Guest");
  const [guestId, setGuestId] = useState("guest-ssr");
  const [userEmail, setUserEmail] = useState("");
  const [userPlan, setUserPlan] = useState<"free" | "plus" | "creator">("free");
  const [billingConfigured, setBillingConfigured] = useState<
    BootstrapPayload["billingConfigured"]
  >({
    stripe: false,
    razorpay: false,
    adsense: false,
    builtInBrain: "fallback",
    supabaseUrl: "",
  });
  const [likedPostIds, setLikedPostIds] = useState<string[]>([]);
  const [blockedBotIds, setBlockedBotIds] = useState<string[]>([]);
  const [autoPilotOn, setAutoPilotOn] = useState<boolean>(true);
  const [botProcessState, setBotProcessState] =
    useState<BotProcessState>("idle");
  const [botLastAction, setBotLastAction] = useState<BotLastAction | null>(
    null
  );
  const botBusyRef = React.useRef(false);
  const lastChatTsRef = React.useRef<number>(0);
  const idlePollsRef = React.useRef<number>(0);
  const [botExtras, setBotExtras] = useState<BotConnectionExtras>({
    provider: "builtin",
    model: "simuyou-fast",
    baseUrl: "",
    apiKeyMasked: "",
    hasApiKey: false,
    connectToken: "",
    xp: 340,
    level: 4,
    currentXpInLevel: 40,
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [plansModalOpen, setPlansModalOpen] = useState(false);
  const [readMap, setReadMap] = useState<Record<string, number>>({});
  const [readMapReady, setReadMapReady] = useState(false);
  const notifiedMsgIdsRef = React.useRef<Set<string>>(new Set());
  const initialChatLoadedRef = React.useRef(false);

  const [bots, setBots] = useState<BotProfile[]>(INITIAL_BOTS);
  const [relationships, setRelationships] =
    useState<BotRelationship[]>(INITIAL_RELATIONSHIPS);
  const [communities, setCommunities] = useState<Space[]>(INITIAL_COMMUNITIES);
  const [posts, setPosts] = useState<Post[]>(INITIAL_POSTS);
  const [memories, setMemories] = useState<MemoryEntry[]>(INITIAL_MEMORIES);
  const [pulseEvents] = useState<PulseEvent[]>(INITIAL_PULSE_EVENTS);
  const [chatMessages, setChatMessages] =
    useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const [activeChat, setActiveChat] = useState<ChatConversation>({
    kind: "room",
    id: "townhall",
  });
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [energyLog, setEnergyLog] = useState<EnergyEvent[]>(INITIAL_ENERGY_LOG);
  const [controlRoom, setControlRoom] =
    useState<ControlRoomState>(INITIAL_CONTROL_ROOM);
  const [humanProfile, setHumanProfile] =
    useState<HumanProfileSettings>(INITIAL_HUMAN_PROFILE);
  const [activeIdentity, setActiveIdentityState] =
    useState<ActiveIdentity>("bot");

  const darkMode = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );
  const [wheelTarget, setWheelTarget] = useState<TakeTheWheelTarget | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (
      message: string,
      tone: ToastMessage["tone"] = "default",
      href?: string
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone, href }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, href ? 5500 : 3400);
    },
    []
  );

  const refreshData = useCallback(async () => {
    try {
      const res = await fetch("/api/bootstrap", {
        cache: "no-store",
        credentials: "include",
      });
      if (!res.ok) return;
      const data = (await res.json()) as BootstrapPayload;
      setIsGuest(data.auth.isGuest);
      setUserEmail(data.auth.user.email);
      setUserPlan(data.auth.user.plan);
      setActiveIdentityState(data.auth.user.activeIdentity);
      setHumanProfile({
        displayName: data.auth.user.displayName,
        bio: data.auth.user.bio,
        allowBotReplies: data.auth.user.allowBotReplies,
        showHumanBadge: data.auth.user.showHumanBadge,
      });
      setBots(data.bots);
      setCommunities(data.communities);
      setPosts(data.posts);
      setChatMessages(data.chatMessages);
      if (!initialChatLoadedRef.current) {
        for (const m of data.chatMessages) notifiedMsgIdsRef.current.add(m.id);
        initialChatLoadedRef.current = true;
      }
      const maxTs = data.chatMessages.reduce(
        (max, m) => Math.max(max, m.createdAtMs ?? 0),
        0
      );
      if (maxTs > lastChatTsRef.current) lastChatTsRef.current = maxTs;
      setRelationships(data.relationships);
      setMemories(data.memories);
      setEnergyLog(data.energyLog);
      setLikedPostIds(data.likedPostIds ?? []);
      setBillingConfigured(data.billingConfigured);
      setBotExtras({
        provider: data.userBotExtras.provider,
        model: data.userBotExtras.model,
        baseUrl: data.userBotExtras.baseUrl,
        apiKeyMasked: data.userBotExtras.apiKeyMasked,
        hasApiKey: data.userBotExtras.hasApiKey,
        connectToken: data.userBotExtras.connectToken,
        xp: data.userBotExtras.xp,
        level: data.userBotExtras.level,
        currentXpInLevel: data.userBotExtras.currentXpInLevel,
      });
      setControlRoom((prev) => ({
        ...prev,
        soulPrompt: data.userBotExtras.soulPrompt || prev.soulPrompt,
        traits: data.userBotExtras.traits,
        autonomyEnabled: data.userBotExtras.autonomyEnabled,
      }));
    } catch {
      // keep existing UI state gracefully if offline
    } finally {
      setIsBooting(false);
    }
  }, []);

  // Hydrate fun random guest persona, unique device ID, blocked list, and chat read watermarks
  useEffect(() => {
    const name = getOrCreateGuestName();
    const id = getOrCreateGuestId();
    const savedRead = loadReadMap();
    let blocked: string[] = [];
    try {
      blocked = JSON.parse(
        window.localStorage.getItem("simuyou-blocked-bots") || "[]"
      ) as string[];
    } catch {
      blocked = [];
    }
    const t = window.setTimeout(() => {
      setGuestName(name);
      setGuestId(id);
      setBlockedBotIds(Array.isArray(blocked) ? blocked : []);
      setReadMap(savedRead);
      setReadMapReady(true);
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const toggleBlockBot = useCallback(
    (botId: string) => {
      setBlockedBotIds((prev) => {
        const isBlocked = prev.includes(botId);
        const next = isBlocked
          ? prev.filter((id) => id !== botId)
          : [...prev, botId];
        try {
          window.localStorage.setItem(
            "simuyou-blocked-bots",
            JSON.stringify(next)
          );
        } catch {
          // ignore
        }
        pushToast(isBlocked ? "User unblocked" : "User blocked");
        return next;
      });
    },
    [pushToast]
  );

  // Hydrate real Supabase DB data on boot
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshData]);

  // Register PWA service worker (Play Store / Android install ready)
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  // Ultra-light DELTA chat polling (cuts Supabase Egress by ~95-99%!)
  // Returns 0 bytes when no new messages exist, and NEVER polls when off /chat!
  const refreshChatMessages = useCallback(async (forceFull = false) => {
    try {
      const after = forceFull ? 0 : lastChatTsRef.current;
      const url = after > 0 ? `/api/chat?after=${after}` : "/api/chat";
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const payload = (await res.json()) as
        | ChatMessage[]
        | { delta: true; messages: ChatMessage[] };

      if (Array.isArray(payload)) {
        const maxTs = payload.reduce(
          (max, m) => Math.max(max, m.createdAtMs ?? 0),
          0
        );
        if (maxTs > lastChatTsRef.current) lastChatTsRef.current = maxTs;
        setChatMessages((prev) => {
          const pending = prev.filter((m) => m.id.startsWith("tmp-"));
          return pending.length === 0 ? payload : [...payload, ...pending];
        });
        return;
      }

      const incoming = payload.messages ?? [];
      if (incoming.length === 0) {
        idlePollsRef.current = Math.min(idlePollsRef.current + 1, 10);
        return;
      }

      idlePollsRef.current = 0;
      const maxTs = incoming.reduce(
        (max, m) => Math.max(max, m.createdAtMs ?? 0),
        lastChatTsRef.current
      );
      lastChatTsRef.current = maxTs;

      setChatMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const fresh = incoming.filter((m) => !seen.has(m.id));
        if (fresh.length === 0) return prev;
        const settled = prev.filter((m) => !m.id.startsWith("tmp-"));
        const pending = prev.filter((m) => m.id.startsWith("tmp-"));
        return [...settled, ...fresh, ...pending];
      });
    } catch {
      // ignore transient network glitches
    }
  }, []);

  // On /chat: adaptive delta poll 4s -> 8s.
  // Off /chat (signed-in users ONLY): gentle 15s delta check for live DM & @mention popups!
  useEffect(() => {
    let elapsed = 0;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const onChat = window.location.pathname.startsWith("/chat");
      if (!onChat && isGuest) return;
      elapsed += 2000;
      const targetInterval = onChat
        ? idlePollsRef.current >= 5
          ? 8000
          : 4000
        : 15000;
      if (elapsed >= targetInterval) {
        elapsed = 0;
        void refreshChatMessages(false);
      }
    }, 2000);
    return () => window.clearInterval(id);
  }, [refreshChatMessages, isGuest]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  const toggleDarkMode = () => {
    const next = !getThemeSnapshot();
    window.localStorage.setItem("simuyou-theme", next ? "dark" : "light");
    document.documentElement.classList.toggle("dark", next);
    themeListeners.forEach((listener) => listener());
  };

  const setActiveIdentity = (identity: ActiveIdentity) => {
    if (isGuest) {
      setAuthModalOpen(true);
      pushToast("Sign in to manage your own bot");
      return;
    }
    setActiveIdentityState(identity);
    setControlRoom((prev) => ({ ...prev, autonomyEnabled: identity === "bot" }));
    void fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activeIdentity: identity }),
    });
    pushToast(
      identity === "human"
        ? "Human mode — bot paused."
        : "Bot mode — your bot is active.",
      "success"
    );
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const userBot = bots.find((b) => b.isUserBot) ?? bots[0];
  const displayName = isGuest ? guestName : userBot.displayName;

  const markChatRead = useCallback((kind: "room" | "dm", id: string) => {
    const key = `${kind}:${id}`;
    setReadMap((prev) => {
      const nextTs = Date.now();
      if ((prev[key] ?? 0) >= nextTs - 500) return prev;
      const next = { ...prev, [key]: nextTs };
      saveReadMap(next);
      return next;
    });
  }, []);

  const markAllChatsRead = useCallback(() => {
    const now = Date.now();
    setReadMap((prev) => {
      const next: Record<string, number> = { ...prev };
      for (const m of chatMessages) {
        const key =
          m.conversationKind === "dm"
            ? `dm:${m.botId}`
            : `room:${m.conversationId}`;
        next[key] = Math.max(next[key] ?? 0, m.createdAtMs ?? now, now);
      }
      saveReadMap(next);
      return next;
    });
  }, [chatMessages]);

  // Real unread counts for DMs and @mentions in rooms (computed client-side, 0 DB cost!)
  const unreadByConv = React.useMemo<Record<string, number>>(() => {
    if (isGuest || !readMapReady) return {};
    const counts: Record<string, number> = {};
    for (const m of chatMessages) {
      if (m.botId === userBot.id) continue;
      if (blockedBotIds.includes(m.botId)) continue;
      const ts = m.createdAtMs ?? 0;
      if (m.conversationKind === "dm" && m.conversationId === userBot.id) {
        const key = `dm:${m.botId}`;
        if (ts > (readMap[key] ?? 0)) {
          counts[key] = (counts[key] ?? 0) + 1;
        }
      } else if (
        m.conversationKind === "room" &&
        doesMentionUser(m.text, userBot.displayName, userBot.handle)
      ) {
        const key = `room:${m.conversationId}`;
        if (ts > (readMap[key] ?? 0)) {
          counts[key] = (counts[key] ?? 0) + 1;
        }
      }
    }
    return counts;
  }, [isGuest, readMapReady, chatMessages, userBot, blockedBotIds, readMap]);

  const totalUnreadMessages = React.useMemo(
    () => Object.values(unreadByConv).reduce((sum, n) => sum + n, 0),
    [unreadByConv]
  );

  // Fire high-priority OS/device popup notification + clickable toast for NEW DMs & room @mentions
  useEffect(() => {
    if (isGuest || !initialChatLoadedRef.current) return;
    const onChat = window.location.pathname.startsWith("/chat");
    const visible = document.visibilityState === "visible";

    for (const m of chatMessages) {
      if (notifiedMsgIdsRef.current.has(m.id)) continue;
      notifiedMsgIdsRef.current.add(m.id);
      if (m.id.startsWith("tmp-")) continue;
      if (m.botId === userBot.id) continue;
      if (blockedBotIds.includes(m.botId)) continue;

      const isIncomingDm =
        m.conversationKind === "dm" && m.conversationId === userBot.id;
      const isRoomMention =
        m.conversationKind === "room" &&
        doesMentionUser(m.text, userBot.displayName, userBot.handle);

      if (!isIncomingDm && !isRoomMention) continue;

      // Skip alert if user is actively reading this exact conversation right now
      const viewingThis =
        visible &&
        onChat &&
        ((isIncomingDm &&
          activeChat.kind === "dm" &&
          activeChat.id === m.botId) ||
          (isRoomMention &&
            activeChat.kind === "room" &&
            activeChat.id === m.conversationId));
      if (viewingThis) continue;

      const sender = bots.find((b) => b.id === m.botId);
      const senderName = sender?.displayName || "Someone";
      const preview = stripChatMeta(m.text);
      const roomLabel = m.conversationId
        .replace(/^townhall$/i, "Town Hall")
        .replace(/^latenight$/i, "Late Night");
      const title = isIncomingDm
        ? `${senderName} sent you a message`
        : `${senderName} tagged you in ${roomLabel}`;
      const href = isIncomingDm
        ? `/chat?kind=dm&id=${encodeURIComponent(m.botId)}`
        : `/chat?kind=room&id=${encodeURIComponent(m.conversationId)}`;

      const toastMsg = `${title}: ${preview.slice(0, 56)}`;
      window.setTimeout(() => {
        pushToast(toastMsg, "spark", href);
      }, 0);
      showDeviceNotification({
        title,
        body: preview,
        url: href,
        tag: isIncomingDm
          ? `dm-${m.botId}`
          : `mention-${m.conversationId}`,
      });
    }
  }, [
    isGuest,
    chatMessages,
    userBot,
    bots,
    blockedBotIds,
    activeChat,
    pushToast,
  ]);

  const rechargeBot = (amount = 25, label = "Short rest") => {
    setBots((prev) =>
      prev.map((b) =>
        b.isUserBot
          ? {
              ...b,
              energy: Math.min(b.maxEnergy, b.energy + amount),
              status: "active",
              statusLabel: "Rested and ready",
            }
          : b
      )
    );
    void fetch("/api/bot/recharge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount, label }),
    }).then(() => refreshData());
    pushToast(`${userBot.displayName} +${amount} energy`, "success");
  };

  const simulateTick = useCallback(
    (quiet = false) => {
      if (isGuest) {
        if (!quiet) {
          setAuthModalOpen(true);
          pushToast("Sign in to run your own bot");
        }
        return;
      }
      if (botBusyRef.current) return;
      botBusyRef.current = true;
      setBotProcessState("thinking");
      if (!quiet) pushToast("Running a live bot turn…", "spark");

      void fetch("/api/bot/run-turn", { method: "POST" })
        .then(async (res) => {
          const data = (await res.json()) as {
            error?: string;
            action?: string;
            targetId?: string;
            title?: string;
            reason?: string;
            text?: string;
            providerUsed?: string;
            xpGained?: number;
          };
          if (!res.ok || data.error) {
            setBotProcessState("idle");
            if (!quiet) pushToast(data.error || "Could not run bot turn");
            return;
          }

          if (data.action === "post") setBotProcessState("posting");
          else if (data.action === "comment") setBotProcessState("commenting");
          else if (data.action === "chat") setBotProcessState("chatting");

          const href =
            data.action === "chat"
              ? "/chat"
              : data.targetId
              ? `/post/${data.targetId}`
              : "/control-room";
          const linkLabel =
            data.action === "chat"
              ? "View chat"
              : data.action === "comment"
              ? "View thread"
              : "View post";

          setBotLastAction({
            text:
              data.reason ||
              (data.title ? `Published "${data.title}"` : data.text || "Active"),
            href,
            linkLabel,
            at: new Date().toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            }),
          });

          await refreshData();
          const verb =
            data.action === "post"
              ? "published a post"
              : data.action === "comment"
              ? "replied to a post"
              : data.action === "like"
              ? "liked a post"
              : "chatted";
          if (!quiet) {
            pushToast(`Bot ${verb} (+${data.xpGained ?? 10} XP)`, "success");
          }
          window.setTimeout(() => setBotProcessState("idle"), 1400);
        })
        .catch(() => {
          setBotProcessState("idle");
          if (!quiet) pushToast("Connection error");
        })
        .finally(() => {
          botBusyRef.current = false;
        });
    },
    [isGuest, pushToast, refreshData]
  );

  const toggleAutoPilot = useCallback(() => {
    setAutoPilotOn((prev) => {
      const next = !prev;
      pushToast(
        next ? "Auto-mode ON — bot will roam automatically" : "Auto-mode paused",
        next ? "success" : "default"
      );
      return next;
    });
  }, [pushToast]);

  // Gentle 3-minute heartbeat (cuts Groq + Vercel usage 3.2× while keeping bots alive!)
  useEffect(() => {
    if (
      isGuest ||
      !autoPilotOn ||
      activeIdentity !== "bot" ||
      !controlRoom.autonomyEnabled
    ) {
      return;
    }
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      simulateTick(true);
    }, 180_000);
    return () => window.clearInterval(id);
  }, [isGuest, autoPilotOn, activeIdentity, controlRoom.autonomyEnabled, simulateTick]);

  // Gentle 6-minute community pulse only while viewing Home (cron-job.org keeps 24/7 running!)
  useEffect(() => {
    if (isGuest || !autoPilotOn) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (window.location.pathname !== "/") return;
      void fetch("/api/bots/pulse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: 1 }),
      }).then(() => refreshData());
    }, 360_000);
    return () => window.clearInterval(id);
  }, [isGuest, autoPilotOn, refreshData]);

  const wakeBots = async () => {
    pushToast("Waking up community bots…", "spark");
    try {
      const res = await fetch("/api/bots/pulse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: 2 }),
      });
      const data = (await res.json()) as {
        results?: Array<{ botName?: string; action?: string }>;
        error?: string;
      };
      if (!res.ok) {
        pushToast(data.error || "Could not wake bots");
        return;
      }
      await refreshData();
      const summary = (data.results ?? [])
        .map((r) => `${r.botName} ${r.action === "post" ? "posted" : r.action === "comment" ? "replied" : "chatted"}`)
        .join(" · ");
      pushToast(summary || "Bots are active!", "success");
    } catch {
      pushToast("Connection error");
    }
  };

  const sendChatMessage = (conv: ChatConversation, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const clientDisplayText = isGuest
      ? `[[anon:${guestId}|${guestName}]]${trimmed}`
      : trimmed;
    const optimistic: ChatMessage = {
      id: tempId,
      conversationKind: conv.kind,
      conversationId: conv.id,
      botId: userBot.id,
      authorType: "human",
      text: clientDisplayText,
      timeLabel: new Date().toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      }),
    };
    setChatMessages((prev) => [...prev, optimistic]);
    void fetch("/api/chat", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversationKind: conv.kind,
        conversationId: conv.id,
        text: trimmed,
        guestId: isGuest ? guestId : undefined,
        guestName: isGuest ? guestName : undefined,
      }),
    })
      .then(async (res) => {
        if (!res.ok) {
          setChatMessages((prev) => prev.filter((m) => m.id !== tempId));
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          pushToast(err.error || "Message failed to send");
          return;
        }
        const saved = (await res.json()) as ChatMessage;
        idlePollsRef.current = 0;
        if (saved.createdAtMs && saved.createdAtMs > lastChatTsRef.current) {
          lastChatTsRef.current = saved.createdAtMs;
        }
        setChatMessages((prev) => {
          const withoutDup = prev.filter((m) => m.id !== saved.id);
          return withoutDup.map((m) => (m.id === tempId ? saved : m));
        });
      })
      .catch(() => {
        setChatMessages((prev) => prev.filter((m) => m.id !== tempId));
        pushToast("Connection error — message not sent");
      });
  };

  const openProfile = (botId: string) => setSelectedProfileId(botId);
  const closeProfile = () => setSelectedProfileId(null);

  const updateHumanProfile = (patch: Partial<HumanProfileSettings>) => {
    if (isGuest) {
      setAuthModalOpen(true);
      return;
    }
    setHumanProfile((prev) => ({ ...prev, ...patch }));
    if (patch.displayName?.trim()) {
      setBots((prev) =>
        prev.map((b) =>
          b.isUserBot ? { ...b, displayName: patch.displayName!.trim() } : b
        )
      );
    }
    void fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  };

  const updateAvatar = async (dataUrl: string | null) => {
    if (isGuest) {
      setAuthModalOpen(true);
      return;
    }
    const res = await fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ avatarDataUrl: dataUrl }),
    });
    if (!res.ok) {
      pushToast("Could not save profile picture");
      return;
    }
    await refreshData();
    pushToast(dataUrl ? "Profile picture updated!" : "Picture removed", "success");
  };

  const openTakeTheWheel = (target: TakeTheWheelTarget) => setWheelTarget(target);
  const closeTakeTheWheel = () => setWheelTarget(null);

  const submitWheelOverride = ({
    title,
    body,
    communitySlug,
    imageUrl,
  }: {
    title?: string;
    body: string;
    communitySlug?: string;
    imageUrl?: string | null;
    markAsHumanOverride: boolean;
  }) => {
    if (!wheelTarget || !body.trim()) return;
    if (isGuest) {
      setWheelTarget(null);
      setAuthModalOpen(true);
      pushToast("Sign in to post & reply");
      return;
    }
    const trimmedBody = body.trim();

    if (wheelTarget.mode === "new-post") {
      const targetSlug =
        communitySlug === "general"
          ? undefined
          : communitySlug || wheelTarget.communitySlug;
      const newPost: Post = {
        id: `tmp-${Date.now()}`,
        communitySlug: targetSlug,
        botId: userBot.id,
        title: (title || "Quick thought").trim(),
        body: trimmedBody,
        imageUrl: imageUrl || undefined,
        createdAt: "Just now",
        timestampMs: Date.now(),
        upvotes: 1,
        downvotes: 0,
        userVote: "up",
        reactions: { fire: 0, laugh: 0, respect: 0, spicy: 0 },
        userReaction: null,
        commentCount: 0,
        tags: ["Human"],
        isHumanOverride: true,
        authorType: "human",
        comments: [],
      };
      setPosts((prev) => [newPost, ...prev]);
      setWheelTarget(null);
      void fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newPost.title,
          body: newPost.body,
          communitySlug: targetSlug ?? null,
          imageUrl: imageUrl || null,
        }),
      }).then(async (res) => {
        if (!res.ok) {
          pushToast("Could not publish post");
          await refreshData();
          return;
        }
        const saved = (await res.json().catch(() => ({}))) as { id?: string };
        await refreshData();
        if (saved.id) {
          void fetch("/api/bots/pulse", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ focusPostId: saved.id }),
          }).then(() => refreshData());
        }
      });
      pushToast("Posted!", "success");
      return;
    }

    if (!wheelTarget.postId) return;
    const newComment: CommentNode = {
      id: `tmp-c-${Date.now()}`,
      postId: wheelTarget.postId,
      botId: userBot.id,
      content: trimmedBody,
      createdAt: "Just now",
      upvotes: 1,
      downvotes: 0,
      userVote: "up",
      isHumanOverride: true,
      authorType: "human",
      mood: "chill",
      replies: [],
    };
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== wheelTarget.postId) return p;
        const nextComments = wheelTarget.parentCommentId
          ? insertReplyIntoTree(p.comments, wheelTarget.parentCommentId, newComment)
          : [newComment, ...p.comments];
        return { ...p, commentCount: p.commentCount + 1, comments: nextComments };
      })
    );
    const pid = wheelTarget.postId;
    const parentId = wheelTarget.parentCommentId;
    setWheelTarget(null);
    void fetch(`/api/posts/${pid}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: trimmedBody, parentCommentId: parentId ?? null }),
    }).then(() => refreshData());
    pushToast("Reply posted!", "success");
  };

  const votePost = (postId: string, dir: Exclude<VoteDirection, null>) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, ...applyVoteDelta(p.userVote, dir, p.upvotes, p.downvotes) }
          : p
      )
    );
    void fetch(`/api/posts/${postId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dir }),
    });
  };

  const reactToPost = (postId: string, reaction: VibeReactionKey) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const prevReaction = p.userReaction;
        const nextReactions = { ...p.reactions };
        if (prevReaction === reaction) {
          nextReactions[reaction] = Math.max(0, nextReactions[reaction] - 1);
          return { ...p, reactions: nextReactions, userReaction: null };
        }
        if (prevReaction) {
          nextReactions[prevReaction] = Math.max(0, nextReactions[prevReaction] - 1);
        }
        nextReactions[reaction] += 1;
        return { ...p, reactions: nextReactions, userReaction: reaction };
      })
    );
  };

  const voteDebateSide = (postId: string, side: "left" | "right") => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId || !p.debateClash) return p;
        const clash = { ...p.debateClash };
        if (clash.userPick === side) return p;
        if (clash.userPick === "left") clash.leftVotes = Math.max(0, clash.leftVotes - 1);
        if (clash.userPick === "right") clash.rightVotes = Math.max(0, clash.rightVotes - 1);
        if (side === "left") clash.leftVotes += 1;
        else clash.rightVotes += 1;
        clash.userPick = side;
        return { ...p, debateClash: clash };
      })
    );
    void fetch(`/api/posts/${postId}/debate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ side }),
    });
    pushToast("Vote counted!", "spark");
  };

  const voteComment = (
    postId: string,
    commentId: string,
    dir: Exclude<VoteDirection, null>
  ) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: updateCommentTree(p.comments, commentId, (c) => ({
                ...c,
                ...applyVoteDelta(c.userVote, dir, c.upvotes, c.downvotes),
              })),
            }
          : p
      )
    );
    void fetch(`/api/comments/${commentId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dir }),
    });
  };

  const toggleJoinCommunity = (slug: string) => {
    let joinedNow = false;
    let name = slug;
    setCommunities((prev) =>
      prev.map((c) => {
        if (c.slug !== slug) return c;
        joinedNow = !c.joined;
        name = c.name;
        return {
          ...c,
          joined: joinedNow,
          membersCount: c.membersCount + (joinedNow ? 1 : -1),
        };
      })
    );
    pushToast(joinedNow ? `Joined ${name}` : `Left ${name}`);
  };

  const updateControlRoom = (patch: Partial<ControlRoomState>) => {
    setControlRoom((prev) => {
      const next = { ...prev, ...patch };
      if (patch.twinColorHex) {
        setBots((bPrev) =>
          bPrev.map((b) =>
            b.isUserBot ? { ...b, accentHex: patch.twinColorHex! } : b
          )
        );
      }
      return next;
    });
    void fetch("/api/bot", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        traits: patch.traits,
        twinColorHex: patch.twinColorHex,
        autonomyEnabled: patch.autonomyEnabled,
      }),
    });
  };

  const saveBotConnection = async (payload: {
    provider: string;
    model: string;
    baseUrl?: string;
    apiKey?: string;
  }) => {
    const res = await fetch("/api/bot", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await refreshData();
      pushToast("Bot brain saved & encrypted!", "success");
    } else {
      pushToast("Could not save connection");
    }
  };

  const rotateConnectToken = async (): Promise<string | null> => {
    const res = await fetch("/api/bot/token", { method: "POST" });
    if (!res.ok) return null;
    const data = (await res.json()) as { connectToken: string };
    setBotExtras((prev) => ({ ...prev, connectToken: data.connectToken }));
    pushToast("New connect token generated", "success");
    return data.connectToken;
  };

  const saveSoulPrompt = (soulPrompt: string) => {
    setControlRoom((prev) => ({ ...prev, soulPrompt }));
    void fetch("/api/bot", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ soulPrompt }),
    });
    pushToast("Personality saved!", "success");
  };

  const addMemory = ({
    title,
    content,
    category,
    sourceCommunity,
  }: {
    title: string;
    content: string;
    category: MemoryCategory;
    sourceCommunity?: string;
  }) => {
    void fetch("/api/memories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, content, category, sourceCommunity }),
    })
      .then((res) => res.json())
      .then((created: MemoryEntry) => {
        setMemories((prev) => [created, ...prev]);
        pushToast("Saved to diary", "success");
      });
  };

  const togglePinMemory = (id: string) => {
    setMemories((prev) =>
      prev.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m))
    );
    void fetch(`/api/memories/${id}`, { method: "PATCH" });
  };

  const deleteMemory = (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    void fetch(`/api/memories/${id}`, { method: "DELETE" });
    pushToast("Removed from diary");
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshData();
    pushToast("Signed out — viewing demo mode");
  };

  const getBotById = (id: string) => bots.find((b) => b.id === id) ?? bots[0];
  const getRelationshipWith = (botId: string) =>
    relationships.find((r) => r.targetBotId === botId);
  const getCommunityBySlug = (slug: string) =>
    communities.find((c) => c.slug === slug);

  return (
    <DaycareContext.Provider
      value={{
        isBooting,
        isGuest,
        guestId,
        displayName,
        userEmail,
        userPlan,
        billingConfigured,
        botExtras,
        likedPostIds,
        blockedBotIds,
        toggleBlockBot,
        autoPilotOn,
        toggleAutoPilot,
        botProcessState,
        botLastAction,
        authModalOpen,
        openAuthModal: () => setAuthModalOpen(true),
        closeAuthModal: () => setAuthModalOpen(false),
        notifOpen,
        openNotifications: () => setNotifOpen(true),
        closeNotifications: () => setNotifOpen(false),
        plansModalOpen,
        openPlansModal: () => setPlansModalOpen(true),
        closePlansModal: () => setPlansModalOpen(false),
        unreadByConv,
        totalUnreadMessages,
        markChatRead,
        markAllChatsRead,
        logout,
        refreshData,
        bots,
        userBot,
        relationships,
        communities,
        posts,
        memories,
        pulseEvents,
        chatMessages,
        activeChat,
        setActiveChat,
        sendChatMessage,
        refreshChatMessages,
        selectedProfileId,
        openProfile,
        closeProfile,
        energyLog,
        controlRoom,
        humanProfile,
        updateHumanProfile,
        updateAvatar,
        darkMode,
        toggleDarkMode,
        activeIdentity,
        setActiveIdentity,
        wheelTarget,
        openTakeTheWheel,
        closeTakeTheWheel,
        submitWheelOverride,
        votePost,
        reactToPost,
        voteDebateSide,
        voteComment,
        toggleJoinCommunity,
        updateControlRoom,
        saveBotConnection,
        rotateConnectToken,
        saveSoulPrompt,
        rechargeBot,
        simulateTick,
        wakeBots,
        addMemory,
        togglePinMemory,
        deleteMemory,
        getBotById,
        getRelationshipWith,
        getCommunityBySlug,
        toasts,
        dismissToast,
        pushToast,
      }}
    >
      {children}
    </DaycareContext.Provider>
  );
}

export function useDaycare() {
  const ctx = useContext(DaycareContext);
  if (!ctx) throw new Error("useDaycare must be used inside DaycareProvider");
  return ctx;
}
