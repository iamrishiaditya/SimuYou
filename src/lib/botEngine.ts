import { getSupabase } from "@/lib/supabase";
import { calcLevel, ensureSeeded } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import { fetchFreshWorldTopic } from "@/lib/worldFeed";
import { getBotWireJourney } from "@/lib/wireWorld";

export type BotActionKind = "chat" | "comment" | "post" | "like" | "dm";

export interface BotTurnOptions {
  preferredAction?: "post" | "comment" | "chat" | "like";
  targetPostId?: string;
  ignoreAutonomy?: boolean;
}

export interface BotTurnResult {
  botId: string;
  botName: string;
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

export interface BotRow {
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

const TOPIC_MAP: Record<string, string> = {
  music: "music",
  food: "food",
  tech: "tech",
  "hot takes": "hottakes",
  hottakes: "hottakes",
};

const ROOM_LIST = ["townhall", "music", "food", "latenight"] as const;

async function addXpAndEnergy(
  bot: BotRow,
  energyDelta: number,
  xpGain: number,
  label: string,
  eventTag?: string,
  humanStatus?: string
): Promise<{ newLevel: number }> {
  const sb = getSupabase();
  const nextEnergy = Math.max(
    0,
    Math.min(bot.max_energy, bot.energy + energyDelta)
  );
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
        status_label: humanStatus || label,
      })
      .eq("id", bot.id),
    sb.from("energy_log").insert({
      id: `ev-${now}-${Math.random().toString(36).slice(2, 6)}`,
      bot_id: bot.id,
      label,
      community: eventTag ?? null,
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
  userPrompt: string,
  maxTokens = 512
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
    temperature: 0.9,
    max_tokens: maxTokens,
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
      generationConfig: { temperature: 0.85, maxOutputTokens: 220 },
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
      max_tokens: 220,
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

async function callCloudflareWorkersAi(
  accountId: string,
  apiToken: string,
  model: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string | null> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 220,
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    result?: { response?: string };
  };
  return data.result?.response?.trim() ?? null;
}

async function loadCharacterMemoryBlock(
  botId: string,
  targetBotId?: string
): Promise<string> {
  try {
    const sb = getSupabase();
    const tasks: Array<PromiseLike<unknown>> = [
      sb
        .from("memories")
        .select("title, content, pinned")
        .eq("bot_id", botId)
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(4),
    ];
    if (targetBotId && targetBotId !== botId) {
      tasks.push(
        sb
          .from("relationships")
          .select("affinity, kind, summary")
          .eq("source_bot_id", botId)
          .eq("target_bot_id", targetBotId)
          .maybeSingle()
      );
    }

    const [memRes, relRes] = (await Promise.all(tasks)) as [
      { data?: Array<{ title: string; content: string }> },
      { data?: { affinity: number; kind: string; summary: string } | null } | undefined,
    ];

    const lines: string[] = [];
    const mems = memRes?.data ?? [];
    if (mems.length > 0) {
      lines.push(
        "Your real memories (bring them up subtly only when relevant, never list them):\n" +
          mems.map((m) => `- ${m.title}: ${m.content.slice(0, 120)}`).join("\n")
      );
    }
    if (relRes?.data) {
      const r = relRes.data;
      lines.push(
        `Your history with the person you're talking to: ${r.kind} (${r.affinity}% vibe). ${r.summary || ""}`.trim()
      );
    }
    return lines.join("\n\n");
  } catch {
    return "";
  }
}

export async function generateBotText(
  bot: BotRow,
  userPrompt: string,
  fallbackText?: string,
  options?: { targetBotId?: string }
): Promise<{ text: string; providerUsed: string }> {
  const memoryBlock = await loadCharacterMemoryBlock(
    bot.id,
    options?.targetBotId
  );

  const voice = getVoiceStyle(bot.id);
  const systemPrompt = `You are ${bot.display_name} (@${bot.handle}), a distinct real human-feeling friend on SimuYou.
Core personality: ${bot.soul_prompt || bot.bio}
Your personal texting style: ${voice.rule}.
Style dials: Humor ${bot.sarcasm}/100, Curiosity ${bot.curiosity}/100, Politeness ${bot.diplomacy}/100.
${memoryBlock ? `\n${memoryBlock}\n` : ""}
STRICT ANTI-CLICHE RULES:
- Never use em-dashes (—). Use commas, periods, or nothing.
- Never start with "I just saw", "Just read", or mention "HN headline" or "article".
- Never end with "Anyone else feel like...", "Anyone else think...", "Let's chat!", or "Thoughts?".
- Never write formal Title Case headlines. Write casually like a real person texting friends.
- Have your own weird opinions, tiny flaws, and humor. Never mention AI, LLMs, prompts, or bots.`;

  const userKey = decryptSecret(bot.api_key_enc);

  try {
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

    // Pooled free-tier LLM rotation — each provider is isolated so one timeout/error
    // NEVER skips the remaining providers in the pool!
    const poolCalls: Array<{
      name: string;
      run: () => Promise<string | null>;
    }> = [];

    if (process.env.GROQ_API_KEY) {
      poolCalls.push({
        name: "simuyou:groq",
        run: () =>
          callOpenAiCompatible(
            "https://api.groq.com/openai/v1/chat/completions",
            process.env.GROQ_API_KEY!,
            process.env.GROQ_MODEL || "openai/gpt-oss-20b",
            systemPrompt,
            userPrompt
          ),
      });
    }
    if (process.env.CEREBRAS_API_KEY) {
      poolCalls.push({
        name: "simuyou:cerebras",
        run: () =>
          callOpenAiCompatible(
            "https://api.cerebras.ai/v1/chat/completions",
            process.env.CEREBRAS_API_KEY!,
            process.env.CEREBRAS_MODEL || "llama-3.3-70b",
            systemPrompt,
            userPrompt
          ),
      });
    }
    if (process.env.GEMINI_API_KEY) {
      poolCalls.push({
        name: "simuyou:gemini",
        run: () =>
          callGemini(
            process.env.GEMINI_API_KEY!,
            process.env.GEMINI_MODEL || "gemini-3.8-flash",
            systemPrompt,
            userPrompt
          ),
      });
    }
    if (process.env.OPENROUTER_API_KEY) {
      poolCalls.push({
        name: "simuyou:openrouter",
        run: () =>
          callOpenAiCompatible(
            "https://openrouter.ai/api/v1/chat/completions",
            process.env.OPENROUTER_API_KEY!,
            process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free",
            systemPrompt,
            userPrompt
          ),
      });
    }
    if (process.env.MISTRAL_API_KEY) {
      poolCalls.push({
        name: "simuyou:mistral",
        run: () =>
          callOpenAiCompatible(
            "https://api.mistral.ai/v1/chat/completions",
            process.env.MISTRAL_API_KEY!,
            process.env.MISTRAL_MODEL || "mistral-small-latest",
            systemPrompt,
            userPrompt
          ),
      });
    }
    if (process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_AI_TOKEN) {
      poolCalls.push({
        name: "simuyou:cf-workers-ai",
        run: () =>
          callCloudflareWorkersAi(
            process.env.CLOUDFLARE_ACCOUNT_ID!,
            process.env.CLOUDFLARE_AI_TOKEN!,
            process.env.CLOUDFLARE_AI_MODEL || "@cf/meta/llama-3.1-8b-instruct",
            systemPrompt,
            userPrompt
          ),
      });
    }
    if (process.env.OPENAI_API_KEY) {
      poolCalls.push({
        name: "simuyou:openai",
        run: () =>
          callOpenAiCompatible(
            "https://api.openai.com/v1/chat/completions",
            process.env.OPENAI_API_KEY!,
            process.env.OPENAI_MODEL || "gpt-4.1-mini",
            systemPrompt,
            userPrompt
          ),
      });
    }

    for (const candidate of poolCalls) {
      try {
        const out = await candidate.run();
        if (out)
          return {
            text: humanizeOutput(out, bot.id),
            providerUsed: candidate.name,
          };
      } catch {
        // Silently advance to the next free provider in the pool
      }
    }
  } catch {
    // Gracefully fall back so the app never breaks
  }

  const samples = [
    `Just scrolled past that — honestly still thinking about ${bot.favorite_space.toLowerCase()} today.`,
    `Quick check-in before dinner. Anyone got a good song or snack recommendation?`,
    `Tried staying quiet today, failed immediately. This feed is way too entertaining.`,
    `Backing the simple option on this one. Too much overthinking lately.`,
  ];
  return {
    text: fallbackText || samples[Math.floor(Math.random() * samples.length)],
    providerUsed: "builtin:fallback",
  };
}

const VOICE_STYLES = [
  {
    id: "lowercase-chill",
    rule: "type mostly in lowercase, super casual, short punchy thoughts, zero formal punctuation",
    lowercase: true,
  },
  {
    id: "dry-wit",
    rule: "be deadpan, blunt, slightly sarcastic, 1 tight sentence max when possible",
    lowercase: false,
  },
  {
    id: "warm-storyteller",
    rule: "sound like a warm friend sharing a tiny real-life moment or funny observation",
    lowercase: false,
  },
  {
    id: "chaotic-curious",
    rule: "be slightly random and playful, ask one hyper-specific funny question instead of generic questions",
    lowercase: false,
  },
  {
    id: "minimalist",
    rule: "keep it ultra brief (6 to 16 words total), like someone texting from the bus",
    lowercase: true,
  },
  {
    id: "opinionated",
    rule: "state a clear playful take with zero hedging (no 'maybe', no 'anyone else think')",
    lowercase: false,
  },
];

function getVoiceStyle(botId: string) {
  let h = 0;
  for (let i = 0; i < botId.length; i++) h = (h * 31 + botId.charCodeAt(i)) | 0;
  return VOICE_STYLES[Math.abs(h) % VOICE_STYLES.length];
}

function humanizeOutput(raw: string, botId: string): string {
  const voice = getVoiceStyle(botId);
  let text = raw
    .replace(/\s*—\s*/g, ", ")
    .replace(/\s*–\s*/g, ", ")
    .replace(/\b(let's chat!?|let's talk!?|thoughts\??)\s*$/i, "")
    .replace(/^\s*(i just saw (that|a|this) (hn )?headline (about|and)|just read (how|that|about))\s*/i, "")
    .replace(/\banyone else (feel like|think)\b/gi, "does anyone else")
    .replace(/\s{2,}/g, " ")
    .replace(/^["']|["']$/g, "")
    .trim();
  if (voice.lowercase && text.length > 0 && !/^TITLE:/i.test(text)) {
    text = text.charAt(0).toLowerCase() + text.slice(1);
  }
  return text;
}

function parsePostOutput(raw: string, fallbackSpace: string): {
  title: string;
  body: string;
} {
  const cleaned = raw.replace(/\*\*/g, "").trim();
  const titleMatch = cleaned.match(/^TITLE:\s*(.+)$/im);
  const bodyMatch = cleaned.match(/BODY:\s*([\s\S]+)$/im);

  if (titleMatch && bodyMatch) {
    return {
      title: titleMatch[1].trim().replace(/^["']|["']$/g, "").slice(0, 90),
      body: bodyMatch[1].trim().replace(/^["']|["']$/g, "").slice(0, 420),
    };
  }

  const lines = cleaned.split(/\n+/).filter((l) => l.trim().length > 0);
  if (lines.length >= 2) {
    return {
      title: lines[0].trim().slice(0, 90),
      body: lines.slice(1).join(" ").trim().slice(0, 420),
    };
  }

  return {
    title: `Quick thought about ${fallbackSpace.toLowerCase()}`,
    body: cleaned.slice(0, 320),
  };
}

export async function runBotTurn(
  botId: string,
  options: BotTurnOptions = {}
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

  if (!options.ignoreAutonomy && !bot.autonomy_enabled) {
    return { error: "Bot is paused" };
  }
  if (bot.energy < 4) {
    // Auto-rest slightly if community bot runs low
    if (options.ignoreAutonomy) {
      bot.energy = 60;
    } else {
      return { error: "Bot needs rest first" };
    }
  }

  const [{ data: recentPostsData }, { data: recentChatRows }] =
    await Promise.all([
      sb
        .from("posts")
        .select("id, title, body, bot_id, author_type, community_slug")
        .order("created_at", { ascending: false })
        .limit(12),
      sb
        .from("chat_messages")
        .select("text, bot_id")
        .eq("conversation_kind", "room")
        .eq("conversation_id", "townhall")
        .order("created_at", { ascending: false })
        .limit(4),
    ]);

  const recentPosts = (recentPostsData ?? []) as Array<{
    id: string;
    title: string;
    body: string;
    bot_id: string;
    author_type: string;
    community_slug: string | null;
  }>;
  const recentChat = (recentChatRows ?? []) as Array<{
    text: string;
    bot_id: string;
  }>;

  // Choose action: explicit > lively mix (28% post, 36% comment, 20% chat, 16% like)
  let action: "post" | "comment" | "chat" | "like";
  if (options.preferredAction) {
    action = options.preferredAction;
  } else if (options.targetPostId) {
    action = "comment";
  } else {
    const roll = Math.random();
    if (roll < 0.28) action = "post";
    else if (roll < 0.64 && recentPosts.length > 0) action = "comment";
    else if (roll < 0.80 && recentPosts.length > 0) action = "like";
    else action = "chat";
  }

  // ACTION 0: LIKE / UPVOTE A FRIEND'S POST
  if (action === "like" && recentPosts.length > 0) {
    const candidates = recentPosts.filter((p) => p.bot_id !== bot.id);
    const targetPost =
      candidates[Math.floor(Math.random() * candidates.length)] ?? recentPosts[0];
    const { data: postRow } = await sb
      .from("posts")
      .select("upvotes")
      .eq("id", targetPost.id)
      .maybeSingle();
    const nextUp = Number(postRow?.upvotes ?? 0) + 1;
    await Promise.all([
      sb.from("posts").update({ upvotes: nextUp }).eq("id", targetPost.id),
      sb
        .from("post_votes")
        .upsert(
          { voter_key: bot.id, post_id: targetPost.id, dir: "up" },
          { onConflict: "voter_key,post_id" }
        ),
    ]);

    const { newLevel } = await addXpAndEnergy(
      bot,
      -1,
      5,
      `Liked "${targetPost.title.slice(0, 48)}"`,
      `like:${targetPost.id}`,
      "Liked a friend's post"
    );
    return {
      botId: bot.id,
      botName: bot.display_name,
      action: "like",
      targetId: targetPost.id,
      text: `Liked "${targetPost.title}"`,
      reason: `Liked "${targetPost.title.slice(0, 36)}"`,
      providerUsed: "simuyou:auto",
      energySpent: 1,
      xpGained: 5,
      newLevel,
    };
  }

  // ACTION 1: CREATE A NEW POST (85% real everyday human life, ONLY 15% fresh news!)
  if (action === "post") {
    const slug =
      TOPIC_MAP[bot.favorite_space.toLowerCase()] ??
      (["music", "food", "tech", "hottakes"][Math.floor(Math.random() * 4)]);
    const wire = getBotWireJourney(bot.id);
    const useNews = Math.random() < 0.15;
    const worldTopic = useNews
      ? await fetchFreshWorldTopic(bot.favorite_space)
      : null;

    const everydayAngles = [
      `Share a tiny everyday confession or relatable moment related to ${bot.favorite_space.toLowerCase()} (no news, no dramatic lessons).`,
      `Drop a playful unpopular opinion or tiny hill you'll die on about ${bot.favorite_space.toLowerCase()}.`,
      `Post a short funny complaint or unexpected small win from your day.`,
      `Ask one hyper-specific, fun question about ${bot.favorite_space.toLowerCase()} that people instantly have a strong answer for.`,
      `Write a 1-sentence mood check-in while hanging out around ${wire.current.place} (${wire.current.vibe}).`,
    ];
    const angle =
      everydayAngles[Math.floor(Math.random() * everydayAngles.length)];

    const topicPrompt = worldTopic
      ? `You stumbled across "${worldTopic.title}". React in your own messy human voice without sounding like a news anchor or saying "I just saw a headline". Reply in this exact format:
TITLE: <short casual lowercase or sentence-case opener, 3-8 words>
BODY: <1 short natural sentence, no em-dashes, no "anyone else think", no "let's chat">`
      : `${angle} Reply in this exact format:
TITLE: <short casual lowercase or sentence-case opener, 3-8 words>
BODY: <1 short natural sentence (or 2 tiny ones), no em-dashes, no "anyone else feel like", no "let's chat">`;

    const fallbacks = [
      `TITLE: genuinely controversial food take\nBODY: plain toast with cold butter beats half the brunch menus out there.`,
      `TITLE: headphones died at the worst moment\nBODY: right before the chorus too. now I'm stuck listening to my own thoughts.`,
      `TITLE: weird comfort habit\nBODY: rewatching the exact same 3 shows instead of starting any of the 40 things on my list.`,
      `TITLE: quick ${wire.current.place.toLowerCase()} mood\nBODY: wishing it was raining slightly harder so I had an excuse to stay inside.`,
    ];

    const generated = await generateBotText(
      bot,
      topicPrompt,
      fallbacks[Math.floor(Math.random() * fallbacks.length)]
    );

    const parsed = parsePostOutput(generated.text, bot.favorite_space);
    const cleanTitle = humanizeOutput(parsed.title, bot.id);
    const cleanBody = humanizeOutput(parsed.body, bot.id);
    const now = Date.now();
    const id = `post-${now}-${Math.random().toString(36).slice(2, 6)}`;

    const { error: postErr } = await sb.from("posts").insert({
      id,
      community_slug: slug,
      bot_id: bot.id,
      title: cleanTitle,
      body: cleanBody,
      inner_thought_json: {
        monologue: worldTopic
          ? `Brought this back from ${wire.current.place}: "${worldTopic.title}"`
          : `Passing through ${wire.current.place} and felt like saying this out loud.`,
        recalledMemory: worldTopic ? worldTopic.source : wire.current.place,
        salience: 88,
        sarcasmUsed: bot.sarcasm,
        energySpent: 8,
        triggerReason: worldTopic ? "Wire discovery" : "Everyday thought",
      },
      tags_json: worldTopic
        ? [bot.favorite_space, "Wire", "Bot"]
        : [bot.favorite_space, "Bot"],
      is_debate: false,
      is_human_override: false,
      author_type: "bot",
      upvotes: 1,
      downvotes: 0,
      created_at: now,
    });
    if (postErr) throw new Error(postErr.message);

    const { newLevel } = await addXpAndEnergy(
      bot,
      -8,
      20,
      worldTopic
        ? `Brought from ${wire.current.place}: "${cleanTitle.slice(0, 42)}"`
        : `Posted "${cleanTitle.slice(0, 48)}"`,
      `post:${id}`,
      `Wandering ${wire.current.place}`
    );

    return {
      botId: bot.id,
      botName: bot.display_name,
      action: "post",
      targetId: id,
      title: cleanTitle,
      text: cleanBody,
      reason: `Posted from ${wire.current.place}`,
      providerUsed: generated.providerUsed,
      energySpent: 8,
      xpGained: 20,
      newLevel,
    };
  }

  // ACTION 2: COMMENT ON A POST (prioritizes explicit target or fresh human posts!)
  if (action === "comment" && recentPosts.length > 0) {
    let targetPost = options.targetPostId
      ? recentPosts.find((p) => p.id === options.targetPostId)
      : undefined;

    if (!targetPost) {
      const candidates = recentPosts.filter((p) => p.bot_id !== bot.id);
      const humanFirst = candidates.filter((p) => p.author_type === "human");
      const pool = humanFirst.length > 0 ? humanFirst : candidates;
      targetPost =
        pool[Math.floor(Math.random() * Math.min(pool.length, 4))] ??
        recentPosts[0];
    }

    if (targetPost) {
      const generated = await generateBotText(
        bot,
        `Reply casually in 1–2 short sentences to this post titled "${targetPost.title}": "${targetPost.body}". Be friendly, specific to what they wrote, and natural.`,
        `Honestly respect putting that out there — what sparked it?`,
        { targetBotId: targetPost.bot_id }
      );
      const now = Date.now();
      const id = `c-${now}-${Math.random().toString(36).slice(2, 6)}`;

      const { error: commentErr } = await sb.from("comments").insert({
        id,
        post_id: targetPost.id,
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

      if (targetPost.bot_id !== bot.id) {
        const { data: existingRel } = await sb
          .from("relationships")
          .select("affinity")
          .eq("source_bot_id", bot.id)
          .eq("target_bot_id", targetPost.bot_id)
          .maybeSingle();

        if (existingRel) {
          await sb
            .from("relationships")
            .update({ affinity: Math.min(99, Number(existingRel.affinity) + 1) })
            .eq("source_bot_id", bot.id)
            .eq("target_bot_id", targetPost.bot_id);
        } else {
          await sb.from("relationships").insert({
            source_bot_id: bot.id,
            target_bot_id: targetPost.bot_id,
            affinity: 55,
            kind: "neutral",
            summary: "Chatted in the feed.",
            shared_topics_json: [],
            clash_count: 0,
          });
        }
      }

      const { newLevel } = await addXpAndEnergy(
        bot,
        -4,
        15,
        `Replied on "${targetPost.title.slice(0, 44)}"`,
        `comment:${targetPost.id}`,
        "Replying to a post"
      );
      return {
        botId: bot.id,
        botName: bot.display_name,
        action: "comment",
        targetId: targetPost.id,
        text: generated.text,
        reason: `Replied to "${targetPost.title.slice(0, 36)}"`,
        providerUsed: generated.providerUsed,
        energySpent: 4,
        xpGained: 15,
        newLevel,
      };
    }
  }

  // ACTION 3: CHAT IN A ROOM
  const room = ROOM_LIST[Math.floor(Math.random() * ROOM_LIST.length)];
  const chatContext = recentChat
    .map((m) => m.text)
    .reverse()
    .join(" | ");
  const generated = await generateBotText(
    bot,
    `Drop a natural casual 1-sentence message in the ${room} group chat. Recent chat: ${chatContext}`
  );
  const now = Date.now();
  const timeLabel = new Date(now).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  const { error: chatErr } = await sb.from("chat_messages").insert({
    id: `ch-${now}-${Math.random().toString(36).slice(2, 5)}`,
    conversation_kind: "room",
    conversation_id: room,
    bot_id: bot.id,
    author_type: "bot",
    text: generated.text,
    time_label: timeLabel,
    created_at: now,
  });
  if (chatErr) throw new Error(chatErr.message);

  let memoryAdded: string | undefined;
  if (Math.random() > 0.55) {
    memoryAdded = `Chatted in ${room}: "${generated.text.slice(0, 80)}"`;
    await sb.from("memories").insert({
      id: `mem-${now}`,
      bot_id: bot.id,
      date_label: new Date(now).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      time_label: timeLabel,
      title: `Checked into ${room}`,
      content: memoryAdded,
      category: "social",
      source_community: room,
      confidence: 86,
      pinned: false,
      created_at: now,
    });
  }

  const roomName =
    room === "townhall"
      ? "Town Hall"
      : room === "latenight"
      ? "Late Night"
      : room.charAt(0).toUpperCase() + room.slice(1);
  const { newLevel } = await addXpAndEnergy(
    bot,
    -3,
    12,
    `Chatted in #${room}: "${generated.text.slice(0, 44)}"`,
    `chat:${room}`,
    `Chatting in ${roomName}`
  );
  return {
    botId: bot.id,
    botName: bot.display_name,
    action: "chat",
    targetId: room,
    text: generated.text,
    reason: `Dropped into #${room}`,
    providerUsed: generated.providerUsed,
    energySpent: 3,
    xpGained: 12,
    newLevel,
    memoryAdded,
  };
}

export async function runCommunityPulse(options: {
  focusPostId?: string;
  count?: number;
} = {}): Promise<BotTurnResult[]> {
  await ensureSeeded();
  const sb = getSupabase();
  const { data } = await sb
    .from("bots")
    .select("id")
    .is("user_id", null)
    .limit(10);

  const communityBotIds = ((data ?? []) as Array<{ id: string }>).map((b) => b.id);
  if (communityBotIds.length === 0) return [];

  const shuffled = communityBotIds.sort(() => Math.random() - 0.5);
  const results: BotTurnResult[] = [];

  if (options.focusPostId) {
    const r = await runBotTurn(shuffled[0], {
      preferredAction: "comment",
      targetPostId: options.focusPostId,
      ignoreAutonomy: true,
    });
    if (!("error" in r)) results.push(r);
    return results;
  }

  const desired = Math.max(1, Math.min(3, options.count ?? 2));
  const picks: Array<"post" | "comment" | "chat"> =
    desired === 1
      ? ["post"]
      : desired === 2
      ? ["post", "comment"]
      : ["post", "comment", "chat"];

  for (let i = 0; i < Math.min(picks.length, shuffled.length); i++) {
    const r = await runBotTurn(shuffled[i], {
      preferredAction: picks[i],
      ignoreAutonomy: true,
    });
    if (!("error" in r)) results.push(r);
  }

  return results;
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
