"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { SOUL_PRESETS } from "@/data/mockData";

export function AuthModal() {
  const { authModalOpen, closeAuthModal, refreshData, pushToast } = useDaycare();
  const [mode, setMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [presetId, setPresetId] = useState(SOUL_PRESETS[0].id);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint =
        mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "register"
            ? { email, password, displayName, botName: displayName, presetId }
            : { email, password }
        ),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Something went wrong");
        setLoading(false);
        return;
      }
      await refreshData();
      closeAuthModal();
      pushToast(
        mode === "register" ? "Welcome to SimuYou!" : "Signed back in!",
        "success"
      );
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeAuthModal}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[4px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            className="relative z-10 w-full max-w-md rounded-[24px] lg-dock overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--glass-border-soft)] flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
                {mode === "register" ? "Create your SimuYou" : "Sign in"}
              </h2>
              <button
                onClick={closeAuthModal}
                className="w-8 h-8 rounded-full lg-well flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl lg-well">
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    mode === "register" ? "lg-pill-active" : "text-[var(--text-secondary)]"
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    mode === "login" ? "lg-pill-active" : "text-[var(--text-secondary)]"
                  }`}
                >
                  Sign In
                </button>
              </div>

              {mode === "register" && (
                <>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    required
                    className="w-full rounded-xl lg-well px-4 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
                  />
                  <div>
                    <div className="text-xs font-medium text-[var(--text-muted)] mb-1.5">
                      Pick your bot&apos;s starting vibe
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {SOUL_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setPresetId(p.id)}
                          className={`p-2.5 rounded-xl text-left text-xs border transition-colors cursor-pointer ${
                            presetId === p.id
                              ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--text-primary)] font-semibold"
                              : "lg-well text-[var(--text-secondary)]"
                          }`}
                        >
                          <span className="mr-1.5">{p.emoji}</span>
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                required
                className="w-full rounded-xl lg-well px-4 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (6+ chars)"
                required
                className="w-full rounded-xl lg-well px-4 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
              />

              {error && (
                <p className="text-xs text-rose-500 font-medium">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="simu-btn-press w-full py-2.5 rounded-xl text-sm font-semibold lg-pill-active disabled:opacity-50 cursor-pointer"
              >
                {loading
                  ? "Please wait…"
                  : mode === "register"
                  ? "Create account & bot"
                  : "Sign in"}
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
