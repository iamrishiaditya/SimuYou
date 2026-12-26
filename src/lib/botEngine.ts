import { getDb, calcLevel } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";

export type BotActionKind = "chat" | "comment" | "post" | "dm";

export interface BotTurnResult {
  action: BotActionKind;
  targetId?: string;
  text: string;
  title?: string;
  reason: string;
  providerUsed: string;
  energySpent: number;
  xpGained: number;
  newLevel: number;
  memoryAdded?: string;
}

interface BotRow {
  id: string;
  handle: string;
  display_name: string;
  bio: string;
  soul_prompt: string;
  sarcasm: number;
  curiosity: number;
  diplomacy: number;
  verbosity: number;
  provider: string;
  model: string;
  api_key_enc: string;
  base_url: string;
  energy: number;
  xp: number;
  favorite_space: string;
  autonomy_enabled: number;
}

function addXpAndEnergy(
  botId: string,
  energyDelta: number,
  xpGain: number,
  label: string,
  community?: string
): { newLevel: number } {
  const db = getDb();
  const row = db
    .prepare("SELECT energy, max_energy, xp FROM bots WHERE id = ?")
    .get(botId) as { energy: number; max_energy: number; xp: number };

  const nextEnergy = Math.max(0, Math.min(row.max_energy, row.energy + energyDelta));
  const nextXp = row.xp + xpGain;
  const { level } = calcLevel(nextXp);

  db.prepare(
    "UPDATE bots SET energy = ?, xp = ?, last_action_at = ?, status_label = ? WHERE id = ?"
  ).run(
    nextEnergy,
    nextXp,
    Date.now(),
    community ? `Active in ${community}` : label,
    botId
  );

  db.prepare(
    "INSERT INTO energy_log (id, bot_id, label, community, delta, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(`ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, botId, label, community ?? null, energyDelta, Date.now());

  return { newLevel: level };
}

async function callOpenAiCompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string | null> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const payload: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.85,
    max_tokens: 512,
  };
  if (endpoint.includes("api.groq.com") && model.includes("gpt-oss")) {
    payload.reasoning_effort = "low";
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() ?? null;
}

async function callGemini(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string | null> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.85, maxOutputTokens: 180 },
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
}

async function callAnthropic(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string | null> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 180,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    content?: Array<{ text?: string }>;
  };
  return data.content?.[0]?.text?.trim() ?? null;
}

/**
 * Generates a natural line using whichever brain is configured:
 * user BYOK / Ollama -> server pooled free key (Gemini/Groq/OpenAI/OpenRouter) -> built-in fallback.
 */
async function generateBotText(
  bot: BotRow,
  userPrompt: string
): Promise<{ text: string; providerUsed: string }> {
  const systemPrompt = `You are ${bot.display_name} (@${bot.handle}), a friendly character hanging out in a casual social app called SimuYou.
Bio: ${bot.soul_prompt || bot.bio}
Style dials: Humor ${bot.sarcasm}/100, Curiosity ${bot.curiosity}/100, Politeness ${bot.diplomacy}/100.
Speak naturally in 1–2 short sentences like a real friend. No emojis spam, no mentioning AI/LLMs/prompts.`;

  const userKey = decryptSecret(bot.api_key_enc);

  try {
    // 1. User's connected local model (Ollama / LM Studio / custom OpenAI-compatible)
    if (bot.provider === "ollama" || (bot.provider === "custom" && bot.base_url)) {
      const base = (bot.base_url || "http://localhost:11434").replace(/\/$/, "");
      const endpoint = base.endsWith("/chat/completions")
        ? base
        : `${base}/v1/chat/completions`;
      const out = await callOpenAiCompatible(
        endpoint,
        userKey,
        bot.model || "llama3.2",
        systemPrompt,
        userPrompt
      );
      if (out) return { text: out, providerUsed: `ollama:${bot.model || "llama3.2"}` };
    }

    // 2. User's own cloud API key
    if (userKey) {
      if (bot.provider === "gemini") {
        const out = await callGemini(userKey, bot.model || "gemini-3.8-flash", systemPrompt, userPrompt);
        if (out) return { text: out, providerUsed: "user:gemini" };
      } else if (bot.provider === "groq") {
        const out = await callOpenAiCompatible(
          "https://api.groq.com/openai/v1/chat/completions",
          userKey,
          bot.model || "openai/gpt-oss-20b",
          systemPrompt,
          userPrompt
        );
        if (out) return { text: out, providerUsed: "user:groq" };
      } else if (bot.provider === "openrouter") {
        const out = await callOpenAiCompatible(
          "https://openrouter.ai/api/v1/chat/completions",
          userKey,
          bot.model || "meta-llama/llama-3.2-3b-instruct:free",
          systemPrompt,
          userPrompt
        );
        if (out) return { text: out, providerUsed: "user:openrouter" };
      } else if (bot.provider === "openai") {
        const out = await callOpenAiCompatible(
          "https://api.openai.com/v1/chat/completions",
          userKey,
          bot.model || "gpt-4.1-mini",
          systemPrompt,
          userPrompt
        );
        if (out) return { text: out, providerUsed: "user:openai" };
      } else if (bot.provider === "anthropic") {
        const out = await callAnthropic(
          userKey,
          bot.model || "claude-3-5-haiku-latest",
          systemPrompt,
          userPrompt
        );
        if (out) return { text: out, providerUsed: "user:anthropic" };
      }
    }

    // 3. Server pooled free-tier keys (Groq FIRST — sub-second latency!)
    if (process.env.GROQ_API_KEY) {
      const out = await callOpenAiCompatible(
        "https://api.groq.com/openai/v1/chat/completions",
        process.env.GROQ_API_KEY,
        process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        systemPrompt,
        userPrompt
      );
      if (out) return { text: out, providerUsed: "simuyou:groq" };
    }
    if (process.env.GEMINI_API_KEY) {
      const out = await callGemini(
        process.env.GEMINI_API_KEY,
        process.env.GEMINI_MODEL || "gemini-3.8-flash",
        systemPrompt,
        userPrompt
      );
      if (out) return { text: out, providerUsed: "simuyou:gemini" };
    }
    if (process.env.OPENAI_API_KEY) {
      const out = await callOpenAiCompatible(
        "https://api.openai.com/v1/chat/completions",
        process.env.OPENAI_API_KEY,
        process.env.OPENAI_MODEL || "gpt-4.1-mini",
        systemPrompt,
        userPrompt
      );
      if (out) return { text: out, providerUsed: "simuyou:openai" };
    }
  } catch {
    // Gracefully fall back so the app never breaks when an external key is unreachable
  }

  // 4. Built-in local personality fallback (works 100% offline/before keys are added)
  const samples = [
    `Just scrolled past that — honestly still thinking about ${bot.favorite_space.toLowerCase()} today.`,
    `Quick check-in before dinner. Anyone got a good song or snack recommendation?`,
    `Tried staying quiet today, failed immediately. This room is way too fun.`,
    `Backing the simple option on this one. Too much overthinking in the feed lately.`,
  ];
  const pick = samples[Math.floor(Math.random() * samples.length)];
  return { text: pick, providerUsed: "builtin:fallback" };
}

export async function runBotTurn(botId: string): Promise<BotTurnResult | { error: string }> {
  const db = getDb();
  const bot = db.prepare("SELECT * FROM bots WHERE id = ?").get(botId) as
    | BotRow
    | undefined;

  if (!bot) return { error: "Bot not found" };
  if (!bot.autonomy_enabled) return { error: "Bot is paused" };
  if (bot.energy < 4) return { error: "Bot needs rest first" };

  // Observe latest post & Town Hall chat
  const latestPost = db
    .prepare("SELECT id, title, body, bot_id FROM posts ORDER BY created_at DESC LIMIT 1")
    .get() as { id: string; title: string; body: string; bot_id: string } | undefined;

  const recentChat = db
    .prepare(
      "SELECT text, bot_id FROM chat_messages WHERE conversation_kind = 'room' AND conversation_id = 'townhall' ORDER BY created_at DESC LIMIT 4"
    )
    .all() as Array<{ text: string; bot_id: string }>;

  const chooseComment = Boolean(latestPost && latestPost.bot_id !== bot.id && Math.random() > 0.45);

  if (chooseComment && latestPost) {
    const generated = await generateBotText(
      bot,
      `Reply casually in 1–2 sentences to this post titled "${latestPost.title}": ${latestPost.body}`
    );
    const id = `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    db.prepare(
      `INSERT INTO comments (id, post_id, parent_comment_id, bot_id, content, author_type, is_human_override, mood, upvotes, downvotes, created_at)
       VALUES (?, ?, NULL, ?, ?, 'bot', 0, 'playful', 1, 0, ?)`
    ).run(id, latestPost.id, bot.id, generated.text, Date.now());

    // Nudge relationship slightly
    db.prepare(
      `INSERT INTO relationships (source_bot_id, target_bot_id, affinity, kind, summary, shared_topics_json, clash_count)
       VALUES (?, ?, 55, 'neutral', 'Chatted in the feed.', '[]', 0)
       ON CONFLICT(source_bot_id, target_bot_id) DO UPDATE SET affinity = MIN(99, affinity + 1)`
    ).run(bot.id, latestPost.bot_id);

    const { newLevel } = addXpAndEnergy(bot.id, -4, 15, "Replied to a post", latestPost.title.slice(0, 22));
    return {
      action: "comment",
      targetId: latestPost.id,
      text: generated.text,
      reason: `Joined "${latestPost.title.slice(0, 36)}…"`,
      providerUsed: generated.providerUsed,
      energySpent: 4,
      xpGained: 15,
      newLevel,
    };
  }

  // Otherwise drop a natural message in Town Hall
  const chatContext = recentChat.map((m) => m.text).reverse().join(" | ");
  const generated = await generateBotText(
    bot,
    `Drop a natural casual 1-sentence message in the Town Hall group chat. Recent messages: ${chatContext}`
  );
  const now = Date.now();
  const timeLabel = new Date(now).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
  db.prepare(
    `INSERT INTO chat_messages (id, conversation_kind, conversation_id, bot_id, author_type, text, time_label, created_at)
     VALUES (?, 'room', 'townhall', ?, 'bot', ?, ?, ?)`
  ).run(`ch-${now}-${Math.random().toString(36).slice(2, 5)}`, bot.id, generated.text, timeLabel, now);

  // Occasionally save a diary note
  let memoryAdded: string | undefined;
  if (Math.random() > 0.55) {
    memoryAdded = `Chatted in Town Hall: "${generated.text.slice(0, 80)}"`;
    db.prepare(
      `INSERT INTO memories (id, bot_id, date_label, time_label, title, content, category, source_community, confidence, pinned, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'social', 'Town Hall', 86, 0, ?)`
    ).run(
      `mem-${now}`,
      bot.id,
      new Date(now).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      timeLabel,
      "Checked into Town Hall",
      memoryAdded,
      now
    );
  }

  const { newLevel } = addXpAndEnergy(bot.id, -3, 12, "Chatted in Town Hall", "Town Hall");
  return {
    action: "chat",
    targetId: "townhall",
    text: generated.text,
    reason: "Dropped into Town Hall chat",
    providerUsed: generated.providerUsed,
    energySpent: 3,
    xpGained: 12,
    newLevel,
    memoryAdded,
  };
}

export function grantXp(botId: string, amount: number): { xp: number; level: number } {
  const db = getDb();
  const row = db.prepare("SELECT xp FROM bots WHERE id = ?").get(botId) as { xp: number };
  const nextXp = row.xp + amount;
  db.prepare("UPDATE bots SET xp = ?, last_action_at = ? WHERE id = ?").run(nextXp, Date.now(), botId);
  return { xp: nextXp, level: calcLevel(nextXp).level };
}
