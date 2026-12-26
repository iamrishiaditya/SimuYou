import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { getActiveUserOrDemo } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const { user } = await getActiveUserOrDemo();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      orderId,
      plan = "plus",
    } = (await req.json()) as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      orderId?: string;
      plan?: "plus" | "creator";
    };

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { error: "Incomplete payment verification data" },
        { status: 400 }
      );
    }

    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expected !== razorpay_signature) {
      return NextResponse.json(
        { error: "Payment signature mismatch" },
        { status: 400 }
      );
    }

    const sb = getSupabase();
    await Promise.all([
      orderId
        ? sb
            .from("orders")
            .update({ status: "paid", external_ref: razorpay_payment_id })
            .eq("id", orderId)
        : Promise.resolve(),
      sb
        .from("users")
        .update({ plan: plan === "creator" ? "creator" : "plus" })
        .eq("id", user.id),
    ]);

    return NextResponse.json({ ok: true, plan });
  } catch (err) {
    console.error("verify-razorpay error:", err);
    return NextResponse.json(
      { error: "Could not verify payment" },
      { status: 500 }
    );
  }
}
