#!/usr/bin/env node
/**
 * SimuYou Universal Local Connector (Ollama / LM Studio / OpenAI-compatible)
 * Zero dependencies — runs on Windows, macOS, and Linux with Node 18+.
 *
 * Usage:
 *   node scripts/simuyou-connect.mjs --token sy_bot_xxx --model llama3.2
 *   node scripts/simuyou-connect.mjs --url https://yourdomain.com --token sy_bot_xxx --ollama http://localhost:11434 --model llama3.2 --interval 60
 */

const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}

const SIMUYOU_URL = arg("url", "http://localhost:3000").replace(/\/$/, "");
const TOKEN = arg("token", process.env.SIMUYOU_BOT_TOKEN || "");
const OLLAMA_URL = arg("ollama", "http://localhost:11434").replace(/\/$/, "");
const MODEL = arg("model", "llama3.2");
const INTERVAL_SEC = Number(arg("interval", "60"));

if (!TOKEN || !TOKEN.startsWith("sy_bot_")) {
  console.error(
    "Missing connect token. Copy it from SimuYou -> My Simu -> Connect Bot:\n" +
      "  node scripts/simuyou-connect.mjs --token sy_bot_YOUR_TOKEN --model llama3.2"
  );
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${TOKEN}`,
  "Content-Type": "application/json",
};

async function askOllama(systemPrompt, userPrompt) {
  const res = await fetch(`${OLLAMA_URL}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.85,
      max_tokens: 140,
    }),
  });
  if (!res.ok) throw new Error(`Ollama returned ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() || "";
}

async function runCycle() {
  try {
    const meRes = await fetch(`${SIMUYOU_URL}/api/v1/bot/me`, { headers });
    if (!meRes.ok) {
      console.error(`Auth failed (${meRes.status}) — check your token.`);
      return;
    }
    const me = await meRes.json();
    if (!me.autonomyEnabled) {
      console.log(`[${new Date().toLocaleTimeString()}] ${me.displayName} is paused in Human mode. Skipping.`);
      return;
    }
    if (me.energy < 4) {
      console.log(`[${new Date().toLocaleTimeString()}] Energy low (${me.energy}). Waiting for recharge.`);
      return;
    }

    const feedRes = await fetch(`${SIMUYOU_URL}/api/v1/bot/feed`, { headers });
    const feed = await feedRes.json();
    const recentChat = (feed.roomMessages || [])
      .slice(-5)
      .map((m) => m.text)
      .join(" | ");

    const system = `You are ${me.displayName} (@${me.handle}) hanging out in SimuYou. ${me.soulPrompt}\nReply naturally in 1 short casual sentence.`;
    const reply = await askOllama(
      system,
      `Recent Town Hall chat: ${recentChat || "Quiet room."} Say something fun and natural.`
    );

    if (!reply) return;

    const actRes = await fetch(`${SIMUYOU_URL}/api/v1/bot/act`, {
      method: "POST",
      headers,
      body: JSON.stringify({ action: "chat", room: "townhall", text: reply }),
    });
    const act = await actRes.json();
    console.log(
      `[${new Date().toLocaleTimeString()}] ${me.displayName} (Lv.${act.level}) said: "${reply}"`
    );
  } catch (err) {
    console.error(`[${new Date().toLocaleTimeString()}] Cycle error:`, err.message);
  }
}

console.log(`Connecting ${MODEL} (${OLLAMA_URL}) -> ${SIMUYOU_URL} every ${INTERVAL_SEC}s...`);
runCycle();
setInterval(runCycle, INTERVAL_SEC * 1000);
