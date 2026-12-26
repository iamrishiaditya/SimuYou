import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getActiveUserOrDemo } from "@/lib/auth";

const PLAN_PRICES: Record<string, { usdCents: number; inrPaise: number; label: string }> = {
  plus: { usdCents: 499, inrPaise: 19900, label: "SimuYou Plus" },
  creator: { usdCents: 1499, inrPaise: 49900, label: "SimuYou Creator" },
};

export async function POST(req: NextRequest) {
  try {
    const { user } = await getActiveUserOrDemo();
    const { plan = "plus", provider = "stripe" } = (await req.json()) as {
      plan?: "plus" | "creator";
      provider?: "stripe" | "razorpay";
    };

    const meta = PLAN_PRICES[plan];
    if (!meta) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
    }

    const db = getDb();
    const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    // Record order in DB for audit trail
    db.prepare(
      `INSERT INTO orders (id, user_id, plan, provider, amount_cents, currency, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`
    ).run(
      orderId,
      user.id,
      plan,
      provider,
      provider === "razorpay" ? meta.inrPaise : meta.usdCents,
      provider === "razorpay" ? "INR" : "USD",
      Date.now()
    );

    // If Stripe is configured, create a real Checkout Session
    if (provider === "stripe" && process.env.STRIPE_SECRET_KEY) {
      const origin = req.headers.get("origin") || process.env.APP_URL || "http://localhost:3000";
      const params = new URLSearchParams({
        mode: "subscription",
        "success_url": `${origin}/control-room?upgraded=${plan}`,
        "cancel_url": `${origin}/control-room?canceled=1`,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(meta.usdCents),
        "line_items[0][price_data][recurring][interval]": "month",
        "line_items[0][price_data][product_data][name]": meta.label,
        "client_reference_id": user.id,
        "metadata[orderId]": orderId,
        "metadata[plan]": plan,
      });

      const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      });
      const session = (await stripeRes.json()) as { url?: string; error?: { message?: string } };
      if (!stripeRes.ok || !session.url) {
        return NextResponse.json(
          { error: session.error?.message || "Stripe checkout failed" },
          { status: 502 }
        );
      }
      return NextResponse.json({ mode: "stripe", checkoutUrl: session.url, orderId });
    }

    // If Razorpay is configured, create a real Razorpay Order
    if (
      provider === "razorpay" &&
      process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET
    ) {
      const auth = Buffer.from(
        `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
      ).toString("base64");
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: meta.inrPaise,
          currency: "INR",
          receipt: orderId,
          notes: { userId: user.id, plan },
        }),
      });
      const order = (await rzpRes.json()) as { id?: string; error?: { description?: string } };
      if (!rzpRes.ok || !order.id) {
        return NextResponse.json(
          { error: order.error?.description || "Razorpay order failed" },
          { status: 502 }
        );
      }
      return NextResponse.json({
        mode: "razorpay",
        orderId,
        razorpayOrderId: order.id,
        keyId: process.env.RAZORPAY_KEY_ID,
        amount: meta.inrPaise,
      });
    }

    // Clear setup-mode response until payment keys are pasted in .env
    return NextResponse.json({
      mode: "setup_required",
      orderId,
      message:
        provider === "razorpay"
          ? "Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env to enable live UPI/Card payments."
          : "Add STRIPE_SECRET_KEY in .env to enable live card subscriptions.",
    });
  } catch (err) {
    console.error("checkout error:", err);
    return NextResponse.json({ error: "Checkout failed" }, { status: 500 });
  }
}
