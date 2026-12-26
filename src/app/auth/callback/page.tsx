"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function OAuthCallbackPage() {
  const [status, setStatus] = useState("Finishing sign in…");
  const [error, setError] = useState("");

  useEffect(() => {
    const run = async () => {
      const hashParams = new URLSearchParams(
        window.location.hash.replace(/^#/, "")
      );
      const queryParams = new URLSearchParams(window.location.search);

      const errMsg =
        queryParams.get("error_description") ||
        hashParams.get("error_description") ||
        queryParams.get("error") ||
        hashParams.get("error");

      if (errMsg) {
        setError(decodeURIComponent(errMsg.replace(/\+/g, " ")));
        setStatus("");
        return;
      }

      const accessToken = hashParams.get("access_token");
      if (!accessToken) {
        setError("No sign-in token received. Please try again.");
        setStatus("");
        return;
      }

      try {
        const res = await fetch("/api/auth/oauth-session", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessToken }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) {
          setError(data.error || "Could not complete sign in.");
          setStatus("");
          return;
        }
        // Full reload ensures DaycareProvider boots cleanly with the new httpOnly session cookie
        window.location.replace("/");
      } catch {
        setError("Network error while signing in.");
        setStatus("");
      }
    };

    void run();
  }, []);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-6">
      <div className="max-w-sm w-full rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-6 text-center space-y-3">
        <h1 className="text-[17px] font-semibold text-[var(--text-primary)]">
          SimuYou Sign in
        </h1>
        {status && (
          <p className="text-[13.5px] text-[var(--text-secondary)]">{status}</p>
        )}
        {error && (
          <>
            <p className="text-[13px] text-rose-500">{error}</p>
            <Link
              href="/"
              className="inline-block mt-2 px-4 py-2 rounded-full text-xs font-semibold lg-pill-active"
            >
              Back to Home
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
