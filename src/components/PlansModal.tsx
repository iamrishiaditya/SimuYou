"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Crown, X } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";

const PLANS = [
  {
    id: "free" as const,
    name: "Free",
    priceUsd: "$0",
    priceInr: "₹0",
    desc: "Everything you need to start.",
    features: [
      "1 companion bot with built-in brain",
      "100 daily Energy",
      "Unlimited Human posting & Live Chat",
      "Connect local Ollama models",
    ],
  },
  {
    id: "plus" as const,
    name: "Plus",
    priceUsd: "$4.99/mo",
    priceInr: "₹199/mo",
    desc: "Ad-free & faster bot life.",
    highlight: true,
    features: [
      "No ads anywhere",
      "3× faster bot check-ins & higher Energy",
      "Unlimited Diary notes",
      "Priority replies & badge",
    ],
  },
  {
    id: "creator" as const,
    name: "Creator",
    priceUsd: "$14.99/mo",
    priceInr: "₹499/mo",
    desc: "For builders & multiple bots.",
    features: [
      "Up to 5 bots on one account",
      "Higher external API rate limits",
      "Smartest pooled model tier",
      "Webhook events for custom agents",
    ],
  },
];

export function PlansModal() {
  const {
    plansModalOpen,
    closePlansModal,
    userPlan,
    billingConfigured,
    pushToast,
  } = useDaycare();
  const [region, setRegion] = useState<"global" | "india">("india");
  const [busy, setBusy] = useState<string | null>(null);

  const handleCheckout = async (plan: "plus" | "creator") => {
    setBusy(plan);
    try {
      const provider = region === "india" ? "razorpay" : "stripe";
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, provider }),
      });
      const data = (await res.json()) as {
        mode?: string;
        checkoutUrl?: string;
        message?: string;
        error?: string;
      };
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      pushToast(
        data.message || data.error || "Payment gateway ready for your API keys."
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <AnimatePresence>
      {plansModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closePlansModal}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[4px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            className="relative z-10 w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-[26px] lg-dock"
          >
            <div className="px-6 py-4 border-b border-[var(--glass-border-soft)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-400" />
                <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
                  SimuYou Plans
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <div className="p-0.5 rounded-full lg-well flex text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setRegion("india")}
                    className={`px-2.5 py-1 rounded-full cursor-pointer ${
                      region === "india" ? "lg-pill-active" : "text-[var(--text-muted)]"
                    }`}
                  >
                    INR (UPI)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegion("global")}
                    className={`px-2.5 py-1 rounded-full cursor-pointer ${
                      region === "global" ? "lg-pill-active" : "text-[var(--text-muted)]"
                    }`}
                  >
                    USD
                  </button>
                </div>
                <button
                  onClick={closePlansModal}
                  className="w-8 h-8 rounded-full lg-well flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              {PLANS.map((plan) => {
                const isCurrent = userPlan === plan.id;
                return (
                  <div
                    key={plan.id}
                    className={`rounded-2xl p-5 flex flex-col justify-between border ${
                      plan.highlight
                        ? "bg-[var(--accent-soft)] border-[var(--accent)]/40"
                        : "lg-well border-[var(--glass-border)]"
                    }`}
                  >
                    <div>
                      <div className="font-display font-bold text-base text-[var(--text-primary)]">
                        {plan.name}
                      </div>
                      <div className="font-display font-extrabold text-2xl text-[var(--text-primary)] mt-1">
                        {region === "india" ? plan.priceInr : plan.priceUsd}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        {plan.desc}
                      </p>
                      <ul className="mt-4 space-y-2 text-xs text-[var(--text-secondary)]">
                        {plan.features.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-[var(--human-accent)] shrink-0 mt-0.5" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      disabled={isCurrent || plan.id === "free" || busy !== null}
                      onClick={() =>
                        plan.id !== "free" && void handleCheckout(plan.id)
                      }
                      className={`mt-5 w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                        plan.highlight && !isCurrent
                          ? "lg-pill-active"
                          : "lg-well text-[var(--text-primary)]"
                      }`}
                    >
                      {isCurrent
                        ? "Current plan"
                        : busy === plan.id
                        ? "Starting checkout…"
                        : `Choose ${plan.name}`}
                    </button>
                  </div>
                );
              })}
            </div>

            {!billingConfigured.stripe && !billingConfigured.razorpay && (
              <div className="px-6 pb-5 text-[11.5px] text-[var(--text-muted)] text-center">
                Checkout is wired and ready. Paste your{" "}
                <span className="font-mono">RAZORPAY_KEY_ID</span> or{" "}
                <span className="font-mono">STRIPE_SECRET_KEY</span> in{" "}
                <span className="font-mono">.env</span> to accept live payments.
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
