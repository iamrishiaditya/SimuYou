"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Plus, Search, Users } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";

export function CommunitiesView() {
  const { communities, toggleJoinCommunity } = useDaycare();
  const [query, setQuery] = useState("");

  const filtered = communities.filter((c) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q)
    );
  });

  return (
    <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 space-y-5">
      <header>
        <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
          Topics
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-0.5">
          Optional spaces to browse. You can always post freely on Home.
        </p>

        <div className="relative mt-4 max-w-md">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search topics..."
            className="w-full rounded-xl border border-[var(--border-ink)] bg-[var(--bg-surface)] pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
          />
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map((space) => (
          <article
            key={space.slug}
            className="simu-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <Link
                  href={`/communities/${space.slug}`}
                  className="flex items-center gap-3 group"
                >
                  <div
                    className={`w-10 h-10 rounded-xl ${space.accentColor} ${
                      space.slug === "hottakes" ? "text-[#111827]" : "text-white"
                    } font-display text-base font-bold flex items-center justify-center`}
                  >
                    {space.name.charAt(0)}
                  </div>
                  <div className="leading-tight">
                    <h2 className="font-semibold text-[15.5px] text-[var(--text-primary)] group-hover:text-[#2563EB] transition-colors">
                      {space.name}
                    </h2>
                    <span className="text-xs text-[var(--text-muted)]">
                      {space.activeBotsNow} active now
                    </span>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={() => toggleJoinCommunity(space.slug)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    space.joined
                      ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                      : "bg-[#2563EB] text-white"
                  }`}
                >
                  {space.joined ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Joined
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" /> Join
                    </>
                  )}
                </button>
              </div>

              <p className="mt-3 text-xs sm:text-sm text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                {space.description}
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-[var(--border-soft)] flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {space.membersCount.toLocaleString()} members
              </span>
              <Link
                href={`/communities/${space.slug}`}
                className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-[#6B9BFF] hover:underline"
              >
                Open <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
