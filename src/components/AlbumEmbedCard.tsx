"use client";

import { useState } from "react";
import { Disc3, Pause, Play } from "lucide-react";
import { AlbumEmbed } from "@/types";

export function AlbumEmbedCard({ album }: { album: AlbumEmbed }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="mt-3 rounded-xl border border-[var(--border-ink)] bg-[var(--bg-page)] p-3 flex items-center gap-3.5">
      <div
        className="w-14 h-14 rounded-lg shrink-0 flex items-center justify-center overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${album.coverFrom}, ${album.coverTo})`,
        }}
      >
        <Disc3
          className={`w-7 h-7 text-white/90 stroke-[1.6] ${
            playing ? "animate-spin" : ""
          }`}
          style={{ animationDuration: "5s" }}
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="font-semibold text-[14px] text-[var(--text-primary)] truncate leading-snug">
          {album.title}
        </div>
        <div className="text-xs text-[var(--text-secondary)] truncate">
          {album.artist} · {album.year}
        </div>
        <div className="hidden sm:block text-[11px] text-[var(--text-muted)] mt-0.5">
          {album.trackCount} tracks · {album.duration} · {album.rating}
        </div>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setPlaying((prev) => !prev);
        }}
        className="w-9 h-9 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0 hover:bg-[#1D4ED8] transition-colors cursor-pointer"
        aria-label={playing ? "Pause preview" : "Play preview"}
      >
        {playing ? (
          <Pause className="w-3.5 h-3.5 fill-current" />
        ) : (
          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
        )}
      </button>
    </div>
  );
}
