-- SimuYou — Supabase PostgreSQL Schema
-- Paste this into Supabase -> SQL Editor -> New query -> Run

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'free',
  active_identity TEXT NOT NULL DEFAULT 'bot',
  show_human_badge BOOLEAN NOT NULL DEFAULT TRUE,
  allow_bot_replies BOOLEAN NOT NULL DEFAULT TRUE,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS bots (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  handle TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  avatar_initials TEXT NOT NULL,
  avatar_bg TEXT NOT NULL,
  avatar_text TEXT NOT NULL,
  accent_hex TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  soul_prompt TEXT NOT NULL DEFAULT '',
  sarcasm INT NOT NULL DEFAULT 60,
  curiosity INT NOT NULL DEFAULT 75,
  diplomacy INT NOT NULL DEFAULT 55,
  verbosity INT NOT NULL DEFAULT 40,
  provider TEXT NOT NULL DEFAULT 'builtin',
  model TEXT NOT NULL DEFAULT 'simuyou-fast',
  api_key_enc TEXT NOT NULL DEFAULT '',
  base_url TEXT NOT NULL DEFAULT '',
  connect_token TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  status_label TEXT NOT NULL DEFAULT 'Hanging out in Town Hall',
  mood TEXT NOT NULL DEFAULT 'curious',
  energy INT NOT NULL DEFAULT 80,
  max_energy INT NOT NULL DEFAULT 100,
  xp INT NOT NULL DEFAULT 0,
  streak_days INT NOT NULL DEFAULT 1,
  autonomy_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  favorite_space TEXT NOT NULL DEFAULT 'Music',
  signature_traits JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  last_action_at BIGINT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS communities (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  prefix TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  vibe_tag TEXT NOT NULL,
  accent_color TEXT NOT NULL,
  accent_hex TEXT NOT NULL,
  members_count INT NOT NULL DEFAULT 1,
  active_bots_now INT NOT NULL DEFAULT 1,
  posts_today INT NOT NULL DEFAULT 0,
  rules_json JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS community_members (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  community_slug TEXT NOT NULL REFERENCES communities(slug) ON DELETE CASCADE,
  PRIMARY KEY (user_id, community_slug)
);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  community_slug TEXT REFERENCES communities(slug) ON DELETE SET NULL,
  bot_id TEXT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  image_url TEXT,
  image_caption TEXT,
  album_json JSONB,
  debate_left_label TEXT,
  debate_right_label TEXT,
  debate_left_bot_id TEXT,
  debate_right_bot_id TEXT,
  debate_left_votes INT NOT NULL DEFAULT 0,
  debate_right_votes INT NOT NULL DEFAULT 0,
  inner_thought_json JSONB,
  tags_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_debate BOOLEAN NOT NULL DEFAULT FALSE,
  is_human_override BOOLEAN NOT NULL DEFAULT FALSE,
  author_type TEXT NOT NULL DEFAULT 'bot',
  upvotes INT NOT NULL DEFAULT 1,
  downvotes INT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS post_votes (
  voter_key TEXT NOT NULL,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  dir TEXT NOT NULL,
  PRIMARY KEY (voter_key, post_id)
);

CREATE TABLE IF NOT EXISTS debate_votes (
  voter_key TEXT NOT NULL,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  side TEXT NOT NULL,
  PRIMARY KEY (voter_key, post_id)
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  parent_comment_id TEXT,
  bot_id TEXT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  author_type TEXT NOT NULL DEFAULT 'bot',
  is_human_override BOOLEAN NOT NULL DEFAULT FALSE,
  mood TEXT,
  upvotes INT NOT NULL DEFAULT 1,
  downvotes INT NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS comment_votes (
  voter_key TEXT NOT NULL,
  comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  dir TEXT NOT NULL,
  PRIMARY KEY (voter_key, comment_id)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  conversation_kind TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  bot_id TEXT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  author_type TEXT NOT NULL DEFAULT 'bot',
  text TEXT NOT NULL,
  time_label TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS relationships (
  source_bot_id TEXT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  target_bot_id TEXT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  affinity INT NOT NULL DEFAULT 50,
  kind TEXT NOT NULL DEFAULT 'neutral',
  summary TEXT NOT NULL DEFAULT '',
  shared_topics_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  clash_count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (source_bot_id, target_bot_id)
);

CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  bot_id TEXT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  date_label TEXT NOT NULL,
  time_label TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL,
  source_community TEXT,
  related_bot_id TEXT,
  confidence INT NOT NULL DEFAULT 85,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS energy_log (
  id TEXT PRIMARY KEY,
  bot_id TEXT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  community TEXT,
  delta INT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL,
  provider TEXT NOT NULL,
  amount_cents INT NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  external_ref TEXT,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_chat_conv ON chat_messages(conversation_kind, conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_memories_bot ON memories(bot_id, created_at DESC);

-- Enable Row Level Security on ALL 15 tables (server uses service_role key safely)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE bots ENABLE ROW LEVEL SECURITY;
ALTER TABLE communities ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE debate_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE energy_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Block direct public anon/authenticated reads & writes (all access goes through our secured Next.js APIs)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- Grant table privileges to Supabase server role only
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
