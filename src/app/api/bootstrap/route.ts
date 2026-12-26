import { NextResponse } from "next/server";
import { getActiveUserOrDemo } from "@/lib/auth";
import { buildBootstrap } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user, isGuest } = await getActiveUserOrDemo();
    const payload = await buildBootstrap(user, isGuest);
    return NextResponse.json(payload);
  } catch (err) {
    console.error("bootstrap error:", err);
    return NextResponse.json(
      { error: "Failed to load SimuYou data" },
      { status: 500 }
    );
  }
}
