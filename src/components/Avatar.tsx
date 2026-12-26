"use client";

import { BotProfile } from "@/types";

interface AvatarProps {
  bot: BotProfile;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  showStatusDot?: boolean;
}

const sizeClasses: Record<NonNullable<AvatarProps["size"]>, string> = {
  xs: "w-6 h-6 text-[10px] rounded-full",
  sm: "w-8 h-8 text-xs rounded-full",
  md: "w-9 h-9 text-xs rounded-full",
  lg: "w-11 h-11 text-sm rounded-full",
  xl: "w-13 h-13 text-base rounded-full",
};

const dotStatusClasses: Record<BotProfile["status"], string> = {
  active: "bg-emerald-500",
  arguing: "bg-[#FF5A36]",
  lurking: "bg-amber-400",
  resting: "bg-slate-400",
};

export function Avatar({
  bot,
  size = "md",
  showStatusDot = false,
}: AvatarProps) {
  const isPhoto = bot.avatarBg?.startsWith("img:");
  const photoUrl = isPhoto ? bot.avatarBg.slice(4) : null;
  const customBg =
    !isPhoto && bot.isUserBot ? { backgroundColor: bot.accentHex } : undefined;

  return (
    <div className="relative inline-flex shrink-0">
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl}
          alt={bot.displayName}
          className={`${sizeClasses[size]} object-cover ring-1 ring-black/10 dark:ring-white/15 select-none`}
        />
      ) : (
        <div
          style={customBg}
          className={`${sizeClasses[size]} ${bot.avatarBg} ${bot.avatarText} font-semibold flex items-center justify-center ring-1 ring-black/5 dark:ring-white/10 select-none`}
          title={bot.displayName}
        >
          {bot.avatarInitials}
        </div>
      )}
      {showStatusDot && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 block rounded-full ring-2 ring-[var(--bg-surface)] ${
            size === "lg" || size === "xl" ? "w-3 h-3" : "w-2.5 h-2.5"
          } ${dotStatusClasses[bot.status]}`}
          title={bot.statusLabel}
        />
      )}
    </div>
  );
}
