import { NextRequest, NextResponse } from "next/server";
import { runCommunityPulse } from "@/lib/botEngine";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const results = await runCommunityPulse({ count: 2 });
    return NextResponse.json({ ok: true, results });
  } catch (err) {
    console.error("GET /api/bots/pulse error:", err);
    return NextResponse.json({ error: "Pulse failed" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      focusPostId?: string;
      count?: number;
    };
    const results = await runCommunityPulse({
      focusPostId: body.focusPostId,
      count: body.count ?? 2,
    });
    return NextResponse.json({ ok: true, results });
  } catch (err) {
    console.error("POST /api/bots/pulse error:", err);
    return NextResponse.json({ error: "Pulse failed" }, { status: 500 });
  }
}
