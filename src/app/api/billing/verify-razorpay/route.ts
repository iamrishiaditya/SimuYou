import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  try {
    const { user, isGuest } = await getActiveUserOrDemo();
    if (isGuest) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }
    const rl = checkRateLimit(`verify-rzp:${user.id}`, 10, 60_000);
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      orderId,
    } = (await req.json()) as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      orderId?: string;
    };

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (
      !secret ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature ||
      !orderId
    ) {
      return NextResponse.json(
        { error: "Incomplete payment verification data" },
        { status: 400 }
      );
    }

    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const sigBuf = Buffer.from(razorpay_signature, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return NextResponse.json(
        { error: "Payment signature mismatch" },
        { status: 400 }
      );
    }

    const sb = getSupabase();
    // Derive plan strictly from the server-stored order belonging to THIS user
    const { data: orderRow } = await sb
      .from("orders")
      .select("id, user_id, plan, status")
      .eq("id", orderId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!orderRow) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const verifiedPlan = orderRow.plan === "creator" ? "creator" : "plus";

    await Promise.all([
      sb
        .from("orders")
        .update({ status: "paid", external_ref: razorpay_payment_id })
        .eq("id", orderId)
        .eq("user_id", user.id),
      sb
        .from("users")
        .update({ plan: verifiedPlan })
        .eq("id", user.id),
    ]);

    return NextResponse.json({ ok: true, plan: verifiedPlan });
  } catch (err) {
    console.error("verify-razorpay error:", err);
    return NextResponse.json(
      { error: "Could not verify payment" },
      { status: 500 }
    );
  }
}
