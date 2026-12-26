import { NextResponse } from "next/server";
import { getActiveUserOrDemo } from "@/lib/auth";
import { buildBootstrap } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user, isGuest } = await getActiveUserOrDemo();
    return NextResponse.json(buildBootstrap(user, isGuest));
  } catch (err) {
    console.error("bootstrap error:", err);
    return NextResponse.json(
      { error: "Failed to load SimuYou data" },
      { status: 500 }
    );
  }
}
