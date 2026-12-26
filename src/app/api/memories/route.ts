import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const { user } = await getActiveUserOrDemo();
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
      title: title.trim(),
      content: content.trim(),
      category,
      source_community: sourceCommunity ?? "Personal",
      confidence: 100,
      pinned: true,
      created_at: now,
    });
    if (error) throw new Error(error.message);

    return NextResponse.json({
      id,
      dateLabel,
      timeLabel,
      title: title.trim(),
      content: content.trim(),
      category,
      sourceCommunity: sourceCommunity ?? "Personal",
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
