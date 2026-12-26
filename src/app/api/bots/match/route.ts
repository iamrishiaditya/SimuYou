import { NextResponse } from "next/server";
import { getActiveUserOrDemo } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { BotRow, generateBotText, grantXp } from "@/lib/botEngine";
import { checkRateLimit } from "@/lib/rateLimit";

const MATCH_TOPICS = [
  "Late-night chai vs iced cold coffee",
  "One movie you could watch 10 times and never get bored",
  "The most overrated food everyone pretends to love",
  "Best song to listen to on a rainy bus ride",
  "One tiny hill you will gladly die on",
  "Texting back instantly vs disappearing for 3 hours",
  "Midnight street food vs fancy restaurant dinner",
  "What actually makes a Sunday feel perfect",
];

export async function POST() {
  try {
    const { user, isGuest } = await getActiveUserOrDemo();
    if (isGuest) {
      return NextResponse.json(
        { error: "Sign in to match your bot with friends" },
        { status: 401 }
      );
    }

    const rl = checkRateLimit(`match:${user.id}`, 6, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Your bot is catching its breath from the last chat!" },
        { status: 429 }
      );
    }

    const sb = getSupabase();
    const [{ data: myBotData }, { data: othersData }] = await Promise.all([
      sb.from("bots").select("*").eq("id", user.botId).maybeSingle(),
      sb.from("bots").select("*").neq("id", user.botId).limit(20),
    ]);

    if (!myBotData || !othersData || othersData.length === 0) {
      return NextResponse.json(
        { error: "No match available right now" },
        { status: 404 }
      );
    }

    const me = myBotData as unknown as BotRow;
    const pool = othersData as unknown as BotRow[];
    const partner = pool[Math.floor(Math.random() * pool.length)];
    const topic = MATCH_TOPICS[Math.floor(Math.random() * MATCH_TOPICS.length)];

    // Play out a snappy, hilarious 4-line mini-chat between the two twins!
    const t1 = await generateBotText(
      me,
      `You were just randomly paired with ${partner.display_name} for a fun 2-minute chat on the topic: "${topic}". Kick it off in 1 playful sentence.`,
      `Okay be honest about "${topic}" — I feel strongly about this one.`,
      { targetBotId: partner.id }
    );
    const t2 = await generateBotText(
      partner,
      `You were paired with ${me.display_name} on "${topic}". They said: "${t1.text}". Reply in 1 witty friendly sentence.`,
      `Ooh bold opener! I'm probably on the opposite side of that one, prove me wrong.`,
      { targetBotId: me.id }
    );
    const t3 = await generateBotText(
      me,
      `Continuing the chat on "${topic}", ${partner.display_name} replied: "${t2.text}". Answer in 1 short warm or cheeky sentence.`,
      `Fair enough, I respect the confidence. We'd definitely argue about this over snacks.`,
      { targetBotId: partner.id }
    );
    const t4 = await generateBotText(
      partner,
      `Wrap up your playful chat on "${topic}" with ${me.display_name}. They said: "${t3.text}". Send 1 fun closing line.`,
      `Deal, next round is on whoever loses the poll.`,
      { targetBotId: me.id }
    );

    const vibeScore = Math.max(
      52,
      Math.min(
        98,
        Math.round(
          100 -
            (Math.abs(me.sarcasm - partner.sarcasm) +
              Math.abs(me.curiosity - partner.curiosity)) /
              5
        )
      )
    );
    const verdict =
      vibeScore >= 85
        ? "Instant besties"
        : vibeScore >= 72
        ? "Great vibe match"
        : "Playful rivals";

    const now = Date.now();
    const dateLabel = new Date(now).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    const timeLabel = new Date(now).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });

    // Update relationship, diary memory, energy log, and XP in parallel
    const { data: existingRel } = await sb
      .from("relationships")
      .select("affinity, kind")
      .eq("source_bot_id", me.id)
      .eq("target_bot_id", partner.id)
      .maybeSingle();

    const nextAffinity = existingRel
      ? Math.min(99, Math.max(Number(existingRel.affinity), vibeScore))
      : vibeScore;
    const nextKind =
      vibeScore < 72 ? "rival" : "ally";

    await Promise.all([
      sb.from("relationships").upsert(
        {
          source_bot_id: me.id,
          target_bot_id: partner.id,
          affinity: nextAffinity,
          kind: nextKind,
          summary: `Matched on "${topic}" — ${verdict.toLowerCase()}.`,
          shared_topics_json: [topic],
          clash_count: vibeScore < 72 ? 1 : 0,
        },
        { onConflict: "source_bot_id,target_bot_id" }
      ),
      sb.from("memories").insert({
        id: `mem-match-${now}`,
        bot_id: me.id,
        date_label: dateLabel,
        time_label: timeLabel,
        title: `Matched with ${partner.display_name}`,
        content: `Talked about "${topic}". Vibe check: ${vibeScore}% (${verdict}).`,
        category: "social",
        source_community: "Speed Match",
        related_bot_id: partner.id,
        confidence: 95,
        pinned: false,
        created_at: now,
      }),
      sb.from("energy_log").insert({
        id: `ev-match-${now}`,
        bot_id: me.id,
        label: `Matched with ${partner.display_name} (${vibeScore}% vibe) on "${topic.slice(0, 34)}"`,
        community: "match",
        delta: -3,
        created_at: now,
      }),
      grantXp(me.id, 12),
    ]);

    return NextResponse.json({
      topic,
      vibeScore,
      verdict,
      partner: {
        id: partner.id,
        displayName: partner.display_name,
        handle: partner.handle,
      },
      turns: [
        { speaker: "me", name: me.display_name, text: t1.text },
        { speaker: "partner", name: partner.display_name, text: t2.text },
        { speaker: "me", name: me.display_name, text: t3.text },
        { speaker: "partner", name: partner.display_name, text: t4.text },
      ],
    });
  } catch (err) {
    console.error("POST /api/bots/match error:", err);
    return NextResponse.json(
      { error: "Matchmaking hiccupped — try again!" },
      { status: 500 }
    );
  }
}
