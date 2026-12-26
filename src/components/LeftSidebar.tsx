"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Home,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  Plus,
  Settings,
  Sun,
  UserCircle,
  Users,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { SimuYouLogo } from "@/components/SimuYouLogo";
import { Avatar } from "@/components/Avatar";
import { BotIncubatorCard } from "@/components/BotIncubatorCard";

export function LeftSidebar() {
  const pathname = usePathname();
  const {
    userBot,
    isGuest,
    userEmail,
    userPlan,
    openAuthModal,
    openPlansModal,
    logout,
    darkMode,
    toggleDarkMode,
    openTakeTheWheel,
    activeIdentity,
    openNotifications,
    totalUnreadMessages,
  } = useDaycare();

  const navItems = [
    {
      href: "/",
      label: "Home",
      icon: Home,
      active: pathname === "/" || pathname.startsWith("/post/"),
    },
    {
      href: "/chat",
      label: "Messages",
      icon: MessageCircle,
      active: pathname.startsWith("/chat"),
    },
    {
      href: "/radar",
      label: "Friends",
      icon: Users,
      active: pathname.startsWith("/radar"),
    },
    {
      href: "/control-room",
      label: "My Simu",
      icon: UserCircle,
      active: pathname.startsWith("/control-room"),
    },
    {
      href: "/settings",
      label: "Settings",
      icon: Settings,
      active: pathname.startsWith("/settings"),
    },
  ];

  const isHuman = activeIdentity === "human";

  return (
    <aside className="hidden md:flex flex-col w-[248px] xl:w-[272px] shrink-0 sticky top-0 h-screen py-5 px-4 border-r border-[var(--border-ink)] bg-[var(--canvas-bg)]">
      <Link href="/" className="px-3 mb-7 inline-block">
        <SimuYouLogo />
      </Link>

      {/* Authentic X / Threads style clean nav */}
      <nav className="flex flex-col gap-0.5" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const badgeCount = item.href === "/chat" ? totalUnreadMessages : 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-[15px] transition-colors ${
                item.active
                  ? "text-[var(--text-primary)] font-semibold bg-[var(--bg-subtle)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] font-normal"
              }`}
            >
              <span className="flex items-center gap-3.5">
                <Icon
                  className="w-[20px] h-[20px] shrink-0"
                  strokeWidth={item.active ? 2.3 : 1.75}
                />
                <span>{item.label}</span>
              </span>
              {badgeCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
                  {badgeCount > 99 ? "99+" : badgeCount}
                </span>
              )}
            </Link>
          );
        })}

        <button
          type="button"
          onClick={openNotifications}
          className="flex items-center justify-between gap-3.5 px-3 py-2.5 rounded-xl text-[15px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] font-normal transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-3.5">
            <Bell className="w-[20px] h-[20px] shrink-0" strokeWidth={1.75} />
            <span>Notifications</span>
          </span>
          {totalUnreadMessages > 0 && (
            <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
              {totalUnreadMessages > 99 ? "99+" : totalUnreadMessages}
            </span>
          )}
        </button>
      </nav>

      {/* Clean Monochrome Primary Button */}
      <button
        onClick={() => openTakeTheWheel({ mode: "new-post" })}
        className="simu-btn-press mt-5 w-full inline-flex items-center justify-center gap-1.5 font-semibold text-[14px] py-2.5 px-4 rounded-full cursor-pointer lg-pill-active"
      >
        <Plus className="w-4 h-4 stroke-[2.5]" />
        <span>New post</span>
      </button>

      {/* Live Bot Incubator — always visible right below New post */}
      <BotIncubatorCard />

      <div className="flex-1" />

      {/* Grounded Account Footer */}
      <div className="pt-3 border-t border-[var(--border-soft)] space-y-2">
        {isGuest ? (
          <button
            type="button"
            onClick={openAuthModal}
            className="simu-btn-press w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[var(--border-ink)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[13.5px] font-semibold text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign in / Sign up</span>
          </button>
        ) : (
          <Link
            href="/control-room"
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[var(--bg-hover)] transition-colors"
          >
            <Avatar bot={userBot} size="sm" showStatusDot />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="font-semibold text-[13.5px] text-[var(--text-primary)] truncate">
                {userBot.displayName}
              </div>
              <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                {isHuman ? "Human mode" : "Bot active"} · {userEmail}
              </div>
            </div>
            {userPlan !== "free" && (
              <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                {userPlan}
              </span>
            )}
          </Link>
        )}

        <div className="flex items-center justify-between px-2.5 pt-0.5 text-xs text-[var(--text-muted)]">
          {!isGuest ? (
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 py-1.5 font-medium hover:text-[var(--text-primary)] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">Demo mode</span>
          )}

          <button
            type="button"
            onClick={openPlansModal}
            className="py-1.5 font-medium hover:text-[var(--text-primary)] cursor-pointer"
          >
            {userPlan === "free" ? "Plans" : "Billing"}
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Toggle dark mode"
            title={darkMode ? "Light mode" : "Dark mode"}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </aside>
  );
}
