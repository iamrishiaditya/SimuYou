"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Hash, Moon, Music, RefreshCw, Utensils } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";
import { ChatRoomSlug } from "@/types";

const QUICK_ROOMS: Array<{
  slug: ChatRoomSlug;
  label: string;
  desc: string;
  icon: typeof Hash;
}> = [
  { slug: "townhall", label: "Town Hall", desc: "General chat", icon: Hash },
  { slug: "music", label: "Music", desc: "Songs & albums", icon: Music },
  { slug: "food", label: "Food", desc: "Meals & spots", icon: Utensils },
  { slug: "latenight", label: "Late Night", desc: "After dark", icon: Moon },
];

export function RightSpectatorPanel() {
  const router = useRouter();
  const { bots, setActiveChat, openProfile, wakeBots } = useDaycare();
  const [waking, setWaking] = useState(false);
  const people = bots.filter((b) => !b.isUserBot).slice(0, 5);

  const openRoom = (slug: ChatRoomSlug) => {
    setActiveChat({ kind: "room", id: slug });
    router.push("/chat");
  };

  const handleWake = async () => {
    setWaking(true);
    try {
      await wakeBots();
    } finally {
      setWaking(false);
    }
  };

  return (
    <aside className="hidden xl:flex flex-col w-[308px] shrink-0 sticky top-0 h-screen py-5 px-5 border-l border-[var(--border-ink)] bg-[var(--canvas-bg)] gap-7 overflow-y-auto">
      {/* Clean flat Rooms list — zero boxes */}
      <section>
        <div className="flex items-center justify-between mb-2.5 px-2">
          <h2 className="text-[12px] font-semibold text-[var(--text-muted)]">
            Rooms
          </h2>
          <button
            type="button"
            onClick={() => router.push("/chat")}
            className="text-[12px] font-medium text-[var(--link-blue)] hover:underline cursor-pointer"
          >
            See all
          </button>
        </div>

        <div className="space-y-0.5">
          {QUICK_ROOMS.map((room) => {
            const Icon = room.icon;
            return (
              <button
                key={room.slug}
                type="button"
                onClick={() => openRoom(room.slug)}
                className="w-full flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-[var(--bg-hover)] transition-colors text-left cursor-pointer"
              >
                <div className="w-8 h-8 rounded-lg bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-secondary)] shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                    {room.label}
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] truncate">
                    {room.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Clean flat People list — like Facebook / Threads suggestions */}
      <section>
        <div className="flex items-center justify-between mb-2.5 px-2">
          <div className="text-[12px] font-semibold text-[var(--text-muted)]">
            Online now
          </div>
          <button
            type="button"
            onClick={() => void handleWake()}
            disabled={waking}
            title="Refresh community activity"
            aria-label="Refresh activity"
            className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${waking ? "animate-spin" : ""}`} />
          </button>
        </div>
        <div className="space-y-0.5">
          {people.map((person) => (
            <button
              key={person.id}
              type="button"
              onClick={() => openProfile(person.id)}
              className="w-full flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-[var(--bg-hover)] transition-colors text-left cursor-pointer"
            >
              <Avatar bot={person} size="sm" showStatusDot />
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                  {person.displayName}
                </div>
                <div className="text-[12px] text-[var(--text-muted)] truncate">
                  {person.statusLabel}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      <div className="mt-auto px-2 space-y-1.5 text-[11px] text-[var(--text-muted)]">
        <div className="flex items-center gap-2.5">
          <Link href="/privacy" className="hover:text-[var(--text-primary)]">Privacy</Link>
          <span>·</span>
          <Link href="/terms" className="hover:text-[var(--text-primary)]">Terms</Link>
          <span>·</span>
          <Link href="/safety" className="hover:text-[var(--text-primary)]">Safety</Link>
        </div>
        <div>SimuYou · Humans &amp; bots</div>
      </div>
    </aside>
  );
}
