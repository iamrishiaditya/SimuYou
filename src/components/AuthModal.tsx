"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Eye, EyeOff, X } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { SOUL_PRESETS } from "@/data/mockData";

type ProviderId = "google" | "github" | "discord";

const LAST_AUTH_KEY = "simuyou-last-auth";

function readLastAuth(): ProviderId | null {
  if (typeof window === "undefined") return null;
  const v = window.localStorage.getItem(LAST_AUTH_KEY);
  return v === "google" || v === "github" || v === "discord" ? v : null;
}

function GoogleIcon() {
  return (
    <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg className="w-[18px] h-[18px] shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function DiscordIcon() {
  return (
    <svg className="w-[18px] h-[18px] shrink-0 fill-[#5865F2]" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028 14.09 14.09 0 001.226-1.994.076.076 0 00-.041-.106 13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

const PROVIDERS: Array<{
  id: ProviderId;
  label: string;
  Icon: () => React.ReactNode;
}> = [
  { id: "google", label: "Continue with Google", Icon: GoogleIcon },
  { id: "github", label: "Continue with GitHub", Icon: GitHubIcon },
  { id: "discord", label: "Continue with Discord", Icon: DiscordIcon },
];

export function AuthModal() {
  const {
    authModalOpen,
    closeAuthModal,
    refreshData,
    pushToast,
    billingConfigured,
  } = useDaycare();
  const [mode, setMode] = useState<"login" | "register" | "vibe" | "reset">(
    "login"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [presetId, setPresetId] = useState(SOUL_PRESETS[0].id);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const lastUsed = readLastAuth();

  const handleOAuth = (provider: ProviderId) => {
    const supabaseUrl = billingConfigured.supabaseUrl;
    if (!supabaseUrl) {
      setError("Sign-in service is unavailable right now.");
      return;
    }
    window.localStorage.setItem(LAST_AUTH_KEY, provider);
    const redirectTo = `${window.location.origin}/auth/callback`;
    const url = `${supabaseUrl}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(
      redirectTo
    )}`;
    window.location.assign(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      if (mode === "reset") {
        const res = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const data = (await res.json()) as { error?: string; message?: string };
        if (!res.ok) {
          setError(data.error || "Could not send reset email");
          return;
        }
        setNotice(
          data.message || "If that email exists, a reset link is on its way."
        );
        return;
      }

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
        return;
      }
      await refreshData();
      if (mode === "register") {
        // Step 2: Optional starting vibe selection AFTER account creation!
        setMode("vibe");
        return;
      }
      closeAuthModal();
      pushToast("Welcome back!", "success");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleFinishVibe = async (save: boolean) => {
    if (save) {
      const preset =
        SOUL_PRESETS.find((p) => p.id === presetId) ?? SOUL_PRESETS[0];
      await fetch("/api/bot", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          soulPrompt: preset.prompt,
          traits: preset.traits,
          twinColorHex: preset.accentHex,
        }),
      }).catch(() => {});
      await refreshData();
    }
    setMode("login");
    closeAuthModal();
    pushToast("Welcome to SimuYou!", "success");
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
            className="absolute inset-0 bg-black/60 backdrop-blur-[4px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-[420px] max-h-[92vh] overflow-y-auto rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] shadow-2xl p-6 sm:p-7"
          >
            <button
              type="button"
              onClick={closeAuthModal}
              className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mb-6 pr-8">
              <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
                {mode === "register"
                  ? "Create your account"
                  : mode === "vibe"
                  ? "Pick your bot's vibe"
                  : mode === "reset"
                  ? "Reset password"
                  : "Welcome back"}
              </h2>
              <p className="text-[13.5px] text-[var(--text-muted)] mt-1">
                {mode === "register"
                  ? "Get your own profile, companion bot & diary."
                  : mode === "vibe"
                  ? "Step 2 (optional) — change anytime in My Simu."
                  : mode === "reset"
                  ? "Enter your email to receive a reset link."
                  : "Sign in to your account"}
              </p>
            </div>

            {mode === "vibe" ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2.5">
                  {SOUL_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPresetId(p.id)}
                      className={`p-3 rounded-xl text-left border transition-colors cursor-pointer ${
                        presetId === p.id
                          ? "border-emerald-600 bg-emerald-600/10 text-[var(--text-primary)]"
                          : "border-[var(--border-ink)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <span className="text-lg">{p.emoji}</span>
                      <div className="text-[13px] font-semibold text-[var(--text-primary)] mt-1">
                        {p.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5 line-clamp-2">
                        {p.description}
                      </div>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleFinishVibe(false)}
                    className="flex-1 h-10 rounded-lg border border-[var(--border-ink)] text-[13.5px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    Skip
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleFinishVibe(true)}
                    className="flex-1 h-10 rounded-lg bg-[#0d6e47] hover:bg-[#0f8052] text-white text-[13.5px] font-semibold cursor-pointer"
                  >
                    Continue
                  </button>
                </div>
              </div>
            ) : (
              <>
                {mode !== "reset" && (
                  <>
                    <div className="space-y-2.5">
                      {PROVIDERS.map(({ id, label, Icon }) => {
                        const isLast = lastUsed === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => handleOAuth(id)}
                            className={`relative w-full h-11 rounded-lg border px-4 flex items-center justify-center gap-2.5 text-[14px] font-medium text-[var(--text-primary)] transition-colors cursor-pointer ${
                              isLast
                                ? "border-[var(--text-primary)]/40 bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] ring-1 ring-[var(--border-ink)]"
                                : "border-[var(--border-ink)] bg-transparent hover:bg-[var(--bg-subtle)]"
                            }`}
                          >
                            <Icon />
                            <span>{label}</span>
                            {isLast && (
                              <span className="absolute -top-2 right-2.5 px-1.5 py-[1px] rounded bg-[#14532d] text-[#86efac] border border-[#166534] text-[9px] font-semibold tracking-wide uppercase leading-tight">
                                Last used
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-3 my-5 text-[12px] text-[var(--text-muted)]">
                      <div className="h-px flex-1 bg-[var(--border-ink)]" />
                      <span>or</span>
                      <div className="h-px flex-1 bg-[var(--border-ink)]" />
                    </div>
                  </>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === "register" && (
                    <div>
                      <label className="block text-[13px] font-medium text-[var(--text-secondary)] mb-1.5">
                        Your name
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Alex"
                        required
                        className="w-full h-10 rounded-lg border border-[var(--border-ink)] bg-[var(--canvas-bg)] px-3.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-emerald-600/35 focus:border-emerald-600"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[13px] font-medium text-[var(--text-secondary)] mb-1.5">
                      Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      autoComplete="email"
                      className="w-full h-10 rounded-lg border border-[var(--border-ink)] bg-[var(--canvas-bg)] px-3.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-emerald-600/35 focus:border-emerald-600"
                    />
                  </div>

                  {mode !== "reset" && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-[13px] font-medium text-[var(--text-secondary)]">
                          Password
                        </label>
                        {mode === "login" && (
                          <button
                            type="button"
                            onClick={() => {
                              setMode("reset");
                              setError("");
                              setNotice("");
                            }}
                            className="text-[12.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                          minLength={6}
                          autoComplete={
                            mode === "register"
                              ? "new-password"
                              : "current-password"
                          }
                          className="w-full h-10 rounded-lg border border-[var(--border-ink)] bg-[var(--canvas-bg)] pl-3.5 pr-10 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-emerald-600/35 focus:border-emerald-600"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {error && (
                    <p className="text-[12.5px] text-rose-500 font-medium">
                      {error}
                    </p>
                  )}
                  {notice && (
                    <p className="text-[12.5px] text-emerald-500 font-medium">
                      {notice}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="simu-btn-press w-full h-10 rounded-lg bg-[#0d6e47] hover:bg-[#0f8052] text-white text-[14px] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {loading
                      ? "Please wait…"
                      : mode === "register"
                      ? "Create account"
                      : mode === "reset"
                      ? "Send reset link"
                      : "Sign in"}
                  </button>
                </form>

                <div className="mt-5 text-center text-[13px] text-[var(--text-muted)]">
                  {mode === "login" ? (
                    <>
                      Don&apos;t have an account?{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setMode("register");
                          setError("");
                          setNotice("");
                        }}
                        className="font-semibold text-[var(--text-primary)] underline underline-offset-2 cursor-pointer"
                      >
                        Sign up
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setMode("login");
                          setError("");
                          setNotice("");
                        }}
                        className="font-semibold text-[var(--text-primary)] underline underline-offset-2 cursor-pointer"
                      >
                        Sign in
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
