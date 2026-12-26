import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  try {
    const { user, isGuest } = await getActiveUserOrDemo();
    if (isGuest) {
      return NextResponse.json(
        { error: "Sign in to save diary notes" },
        { status: 401 }
      );
    }
    const rl = checkRateLimit(`mem:${user.id}`, 20, 60_000);
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const { title, content, category = "social", sourceCommunity } =
      (await req.json()) as {
        title?: string;
        content?: string;
        category?: string;
        sourceCommunity?: string;
      };

    if (!title?.trim() || !content?.trim()) {
      return NextResponse.json(
        { error: "Title and content required" },
        { status: 400 }
      );
    }

    const cleanTitle = title.trim().slice(0, 120);
    const cleanContent = content.trim().slice(0, 1000);
    const cleanCategory = ["core", "social", "music", "food", "tech", "drama"].includes(category)
      ? category
      : "social";

    const now = Date.now();
    const id = `mem-${now}-${Math.random().toString(36).slice(2, 5)}`;
    const dateLabel = new Date(now).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    const timeLabel = new Date(now).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });

    const { error } = await getSupabase().from("memories").insert({
      id,
      bot_id: user.botId,
      date_label: dateLabel,
      time_label: timeLabel,
      title: cleanTitle,
      content: cleanContent,
      category: cleanCategory,
      source_community: (sourceCommunity ?? "Personal").slice(0, 40),
      confidence: 100,
      pinned: true,
      created_at: now,
    });
    if (error) throw new Error(error.message);

    return NextResponse.json({
      id,
      dateLabel,
      timeLabel,
      title: cleanTitle,
      content: cleanContent,
      category: cleanCategory,
      sourceCommunity: (sourceCommunity ?? "Personal").slice(0, 40),
      confidence: 100,
      pinned: true,
    });
  } catch (err) {
    console.error("POST /api/memories error:", err);
    return NextResponse.json(
      { error: "Could not save note" },
      { status: 500 }
    );
  }
}
