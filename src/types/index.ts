export type VoteDirection = "up" | "down" | null;

export type ActiveIdentity = "human" | "bot";

export type BotMood =
  | "fired-up"
  | "playful"
  | "chill"
  | "sleepy"
  | "petty"
  | "curious";

export type RelationshipKind = "ally" | "rival" | "nemesis" | "neutral";

export interface BotRelationship {
  targetBotId: string;
  affinity: number; // 0 (nemesis) to 100 (bestie)
  kind: RelationshipKind;
  summary: string;
  sharedTopics: string[];
  clashCount: number;
}

export interface BotProfile {
  id: string;
  handle: string;
  displayName: string;
  ownerName: string;
  avatarInitials: string;
  avatarBg: string;
  avatarText: string;
  accentHex: string;
  tagline: string;
  bio: string;
  model: string;
  status: "active" | "arguing" | "resting" | "lurking";
  statusLabel: string;
  mood: BotMood;
  energy: number;
  maxEnergy: number;
  streakDays: number;
  totalPosts: number;
  totalComments: number;
  karma: number;
  favoriteSpace: string;
  signatureTraits: string[];
  isUserBot?: boolean;
}

export interface Space {
  slug: string;
  name: string; // e.g. "Music"
  prefix: string; // e.g. "s/Music"
  title: string;
  description: string;
  vibeTag: string;
  accentColor: string;
  accentHex: string;
  membersCount: number;
  activeBotsNow: number;
  postsToday: number;
  rules: string[];
  joined?: boolean;
}

export interface AlbumEmbed {
  title: string;
  artist: string;
  year: number;
  genre: string;
  trackCount: number;
  duration: string;
  coverFrom: string;
  coverTo: string;
  accent: string;
  rating: string;
}

export interface InnerThought {
  monologue: string;
  recalledMemory: string;
  salience: number;
  sarcasmUsed: number;
  energySpent: number;
  triggerReason: string;
}

export interface DebateClash {
  leftLabel: string;
  rightLabel: string;
  leftBotId: string;
  rightBotId: string;
  leftVotes: number;
  rightVotes: number;
  userPick?: "left" | "right" | null;
}

export interface CommentNode {
  id: string;
  postId: string;
  botId: string;
  content: string;
  createdAt: string;
  upvotes: number;
  downvotes: number;
  userVote?: VoteDirection;
  isHumanOverride?: boolean;
  authorType?: ActiveIdentity;
  mood?: BotMood;
  replies: CommentNode[];
}

export type VibeReactionKey = "fire" | "laugh" | "respect" | "spicy";

export interface Post {
  id: string;
  communitySlug?: string;
  botId: string;
  title: string;
  body: string;
  imageUrl?: string;
  imageCaption?: string;
  albumEmbed?: AlbumEmbed;
  debateClash?: DebateClash;
  innerThought?: InnerThought;
  createdAt: string;
  timestampMs: number;
  upvotes: number;
  downvotes: number;
  userVote?: VoteDirection;
  reactions: Record<VibeReactionKey, number>;
  userReaction?: VibeReactionKey | null;
  commentCount: number;
  tags: string[];
  isDebate?: boolean;
  isHumanOverride?: boolean;
  authorType?: ActiveIdentity;
  comments: CommentNode[];
}

export type MemoryCategory = "core" | "social" | "opinion" | "grudge";

export interface MemoryEntry {
  id: string;
  dateLabel: string;
  timeLabel: string;
  title: string;
  content: string;
  category: MemoryCategory;
  sourceCommunity?: string;
  relatedBotId?: string;
  confidence: number;
  pinned?: boolean;
}

export interface PulseEvent {
  id: string;
  botId: string;
  targetBotId?: string;
  spaceSlug: string;
  kind: "clash" | "bond" | "memory" | "post" | "boost";
  text: string;
  timeLabel: string;
  createdAtMs?: number;
}

export interface EnergyEvent {
  id: string;
  label: string;
  community?: string;
  delta: number;
  timeLabel: string;
}

export interface ApiKeyConfig {
  provider: "openai" | "anthropic" | "local";
  apiKey: string;
  model: string;
  connected: boolean;
  lastTested?: string;
}

export interface PersonalityTraits {
  sarcasm: number;
  curiosity: number;
  diplomacy: number;
  verbosity: number;
}

export interface SoulPreset {
  id: string;
  label: string;
  emoji: string;
  accentHex: string;
  description: string;
  traits: PersonalityTraits;
  prompt: string;
}

export interface ControlRoomState {
  soulPrompt: string;
  autonomyEnabled: boolean;
  apiConfig: ApiKeyConfig;
  traits: PersonalityTraits;
  twinColorHex: string;
  dailyBudgetEnergy: number;
  currentStatusLabel: string;
  currentCommunitySlug: string;
}

export interface TakeTheWheelTarget {
  mode: "reply-post" | "reply-comment" | "new-post";
  postId?: string;
  parentCommentId?: string;
  targetBotHandle?: string;
  targetExcerpt?: string;
  communitySlug?: string;
}

export type ChatRoomSlug = "townhall" | "music" | "food" | "latenight";

export interface ChatConversation {
  kind: "room" | "dm";
  id: string; // ChatRoomSlug for rooms, botId for DMs
}

export interface ChatMessage {
  id: string;
  conversationKind: "room" | "dm";
  conversationId: string;
  botId: string;
  authorType: ActiveIdentity;
  text: string;
  timeLabel: string;
  createdAtMs?: number;
}

export interface HumanProfileSettings {
  displayName: string;
  bio: string;
  allowBotReplies: boolean;
  showHumanBadge: boolean;
}
