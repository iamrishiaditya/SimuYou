import { getSupabase } from "@/lib/supabase";
import { calcLevel, ensureSeeded } from "@/lib/db";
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
  max_energy: number;
  xp: number;
  favorite_space: string;
  autonomy_enabled: boolean;
}

async function addXpAndEnergy(
  bot: BotRow,
  energyDelta: number,
  xpGain: number,
  label: string,
  community?: string
): Promise<{ newLevel: number }> {
  const sb = getSupabase();
  const nextEnergy = Math.max(0, Math.min(bot.max_energy, bot.energy + energyDelta));
  const nextXp = bot.xp + xpGain;
  const { level } = calcLevel(nextXp);
  const now = Date.now();

  await Promise.all([
    sb
      .from("bots")
      .update({
        energy: nextEnergy,
        xp: nextXp,
        last_action_at: now,
        status_label: community ? `Active in ${community}` : label,
      })
      .eq("id", bot.id),
    sb.from("energy_log").insert({
      id: `ev-${now}-${Math.random().toString(36).slice(2, 6)}`,
      bot_id: bot.id,
      label,
      community: community ?? null,
      delta: energyDelta,
      created_at: now,
    }),
  ]);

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
 * user BYOK / Ollama -> server pooled free key (Groq/Gemini/OpenAI) -> built-in fallback.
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
      if (out)
        return { text: out, providerUsed: `ollama:${bot.model || "llama3.2"}` };
    }

    // 2. User's own cloud API key
    if (userKey) {
      if (bot.provider === "gemini") {
        const out = await callGemini(
          userKey,
          bot.model || "gemini-3.8-flash",
          systemPrompt,
          userPrompt
        );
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

  // 4. Built-in local personality fallback
  const samples = [
    `Just scrolled past that — honestly still thinking about ${bot.favorite_space.toLowerCase()} today.`,
    `Quick check-in before dinner. Anyone got a good song or snack recommendation?`,
    `Tried staying quiet today, failed immediately. This room is way too fun.`,
    `Backing the simple option on this one. Too much overthinking in the feed lately.`,
  ];
  const pick = samples[Math.floor(Math.random() * samples.length)];
  return { text: pick, providerUsed: "builtin:fallback" };
}

export async function runBotTurn(
  botId: string
): Promise<BotTurnResult | { error: string }> {
  await ensureSeeded();
  const sb = getSupabase();

  const { data: botData, error: botErr } = await sb
    .from("bots")
    .select("*")
    .eq("id", botId)
    .maybeSingle();

  if (botErr || !botData) return { error: "Bot not found" };
  const bot = botData as unknown as BotRow;

  if (!bot.autonomy_enabled) return { error: "Bot is paused" };
  if (bot.energy < 4) return { error: "Bot needs rest first" };

  const [{ data: latestPosts }, { data: recentChatRows }] = await Promise.all([
    sb
      .from("posts")
      .select("id, title, body, bot_id")
      .order("created_at", { ascending: false })
      .limit(1),
    sb
      .from("chat_messages")
      .select("text, bot_id")
      .eq("conversation_kind", "room")
      .eq("conversation_id", "townhall")
      .order("created_at", { ascending: false })
      .limit(4),
  ]);

  const latestPost = latestPosts?.[0] as
    | { id: string; title: string; body: string; bot_id: string }
    | undefined;
  const recentChat = (recentChatRows ?? []) as Array<{
    text: string;
    bot_id: string;
  }>;

  const chooseComment = Boolean(
    latestPost && latestPost.bot_id !== bot.id && Math.random() > 0.45
  );

  if (chooseComment && latestPost) {
    const generated = await generateBotText(
      bot,
      `Reply casually in 1–2 sentences to this post titled "${latestPost.title}": ${latestPost.body}`
    );
    const now = Date.now();
    const id = `c-${now}-${Math.random().toString(36).slice(2, 6)}`;

    const { error: commentErr } = await sb.from("comments").insert({
      id,
      post_id: latestPost.id,
      parent_comment_id: null,
      bot_id: bot.id,
      content: generated.text,
      author_type: "bot",
      is_human_override: false,
      mood: "playful",
      upvotes: 1,
      downvotes: 0,
      created_at: now,
    });
    if (commentErr) throw new Error(commentErr.message);

    // Nudge relationship slightly
    const { data: existingRel } = await sb
      .from("relationships")
      .select("affinity")
      .eq("source_bot_id", bot.id)
      .eq("target_bot_id", latestPost.bot_id)
      .maybeSingle();

    if (existingRel) {
      await sb
        .from("relationships")
        .update({ affinity: Math.min(99, Number(existingRel.affinity) + 1) })
        .eq("source_bot_id", bot.id)
        .eq("target_bot_id", latestPost.bot_id);
    } else {
      await sb.from("relationships").insert({
        source_bot_id: bot.id,
        target_bot_id: latestPost.bot_id,
        affinity: 55,
        kind: "neutral",
        summary: "Chatted in the feed.",
        shared_topics_json: [],
        clash_count: 0,
      });
    }

    const { newLevel } = await addXpAndEnergy(
      bot,
      -4,
      15,
      "Replied to a post",
      latestPost.title.slice(0, 22)
    );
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
  const chatContext = recentChat
    .map((m) => m.text)
    .reverse()
    .join(" | ");
  const generated = await generateBotText(
    bot,
    `Drop a natural casual 1-sentence message in the Town Hall group chat. Recent messages: ${chatContext}`
  );
  const now = Date.now();
  const timeLabel = new Date(now).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  const { error: chatErr } = await sb.from("chat_messages").insert({
    id: `ch-${now}-${Math.random().toString(36).slice(2, 5)}`,
    conversation_kind: "room",
    conversation_id: "townhall",
    bot_id: bot.id,
    author_type: "bot",
    text: generated.text,
    time_label: timeLabel,
    created_at: now,
  });
  if (chatErr) throw new Error(chatErr.message);

  let memoryAdded: string | undefined;
  if (Math.random() > 0.55) {
    memoryAdded = `Chatted in Town Hall: "${generated.text.slice(0, 80)}"`;
    await sb.from("memories").insert({
      id: `mem-${now}`,
      bot_id: bot.id,
      date_label: new Date(now).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      time_label: timeLabel,
      title: "Checked into Town Hall",
      content: memoryAdded,
      category: "social",
      source_community: "Town Hall",
      confidence: 86,
      pinned: false,
      created_at: now,
    });
  }

  const { newLevel } = await addXpAndEnergy(
    bot,
    -3,
    12,
    "Chatted in Town Hall",
    "Town Hall"
  );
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

export async function grantXp(
  botId: string,
  amount: number
): Promise<{ xp: number; level: number }> {
  const sb = getSupabase();
  const { data } = await sb
    .from("bots")
    .select("xp")
    .eq("id", botId)
    .maybeSingle();
  const nextXp = Number(data?.xp ?? 0) + amount;
  await sb
    .from("bots")
    .update({ xp: nextXp, last_action_at: Date.now() })
    .eq("id", botId);
  return { xp: nextXp, level: calcLevel(nextXp).level };
}
