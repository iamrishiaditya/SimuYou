"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Home,
  Loader2,
  MessageCircle,
  Moon,
  Plus,
  Settings,
  Sun,
  Users,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { LeftSidebar } from "@/components/LeftSidebar";
import { RightSpectatorPanel } from "@/components/RightSpectatorPanel";
import { TakeTheWheelModal } from "@/components/TakeTheWheelModal";
import { ProfileDrawer } from "@/components/ProfileDrawer";
import { AuthModal } from "@/components/AuthModal";
import { PlansModal } from "@/components/PlansModal";
import { ToastContainer } from "@/components/ToastContainer";
import { SimuYouLogo } from "@/components/SimuYouLogo";
import { MobileBotBar } from "@/components/BotIncubatorCard";
import { Avatar } from "@/components/Avatar";
import { NotificationsDrawer } from "@/components/NotificationsDrawer";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    isBooting,
    userBot,
    displayName,
    darkMode,
    toggleDarkMode,
    openTakeTheWheel,
    isGuest,
    openAuthModal,
    notifOpen,
    openNotifications,
    closeNotifications,
    totalUnreadMessages,
  } = useDaycare();
  const isChatRoute = pathname.startsWith("/chat");
  const isControlRoute = pathname.startsWith("/control-room");
  const isPublicLegal =
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname === "/safety" ||
    pathname.startsWith("/u/") ||
    pathname.startsWith("/@") ||
    pathname.startsWith("/auth/");

  // Prevent flashing mock/cached demo content before real Supabase session loads!
  if (isBooting && !isPublicLegal) {
    return (
      <div className="min-h-screen bg-[var(--canvas-bg)] text-[var(--text-primary)] flex flex-col items-center justify-center gap-3">
        <SimuYouLogo />
        <Loader2 className="w-5 h-5 text-[var(--text-muted)] animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--canvas-bg)] text-[var(--text-primary)]">
      {/* Crisp Solid Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-40 border-b border-[var(--border-ink)] bg-[var(--canvas-bg)]">
        <div className="flex items-center justify-between px-4 h-13">
          <Link href="/">
            <SimuYouLogo />
          </Link>

          <div className="flex items-center gap-1">
            {isGuest && (
              <button
                type="button"
                onClick={openAuthModal}
                className="px-3 py-1 rounded-full text-[12px] font-semibold border border-[var(--border-ink)] bg-[var(--bg-subtle)] text-[var(--text-primary)] cursor-pointer mr-1"
              >
                Sign in
              </button>
            )}
            <button
              type="button"
              onClick={openNotifications}
              className="relative w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4.5 h-4.5" />
              {totalUnreadMessages > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-bold flex items-center justify-center leading-none tabular-nums">
                  {totalUnreadMessages > 99 ? "99+" : totalUnreadMessages}
                </span>
              )}
            </button>
            <Link
              href="/settings"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              aria-label="Settings"
            >
              <Settings className="w-4.5 h-4.5" />
            </Link>
            <button
              onClick={toggleDarkMode}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
            </button>
          </div>
        </div>

        {/* Sleek Live Bot Headline visible across ALL mobile tabs */}
        {!isControlRoute && !isPublicLegal && <MobileBotBar />}
      </header>

      {/* Clean Full-Width 3-Column Shell */}
      <div className="w-full flex min-h-screen">
        <LeftSidebar />

        <main
          className={`flex-1 min-w-0 ${
            isChatRoute ? "pb-0" : "pb-24 md:pb-12"
          }`}
        >
          {children}
        </main>

        {!isChatRoute && <RightSpectatorPanel />}
      </div>

      {/* Native-feeling Mobile Bottom Tab Bar with clear labels & real profile photo */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-ink)] bg-[var(--canvas-bg)] h-16 flex items-center justify-around px-1 pb-[env(safe-area-inset-bottom)]"
        aria-label="Mobile navigation"
      >
        <Link
          href="/"
          className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors ${
            pathname === "/" || pathname.startsWith("/post/")
              ? "text-[var(--text-primary)]"
              : "text-[var(--text-muted)]"
          }`}
        >
          <Home
            className="w-5 h-5"
            strokeWidth={pathname === "/" ? 2.4 : 1.75}
          />
          <span className="text-[10.5px] font-medium leading-none">Home</span>
        </Link>

        <Link
          href="/chat"
          className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors ${
            pathname.startsWith("/chat")
              ? "text-[var(--text-primary)]"
              : "text-[var(--text-muted)]"
          }`}
        >
          <span className="relative inline-flex">
            <MessageCircle
              className="w-5 h-5"
              strokeWidth={pathname.startsWith("/chat") ? 2.4 : 1.75}
            />
            {totalUnreadMessages > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-bold flex items-center justify-center leading-none tabular-nums ring-2 ring-[var(--canvas-bg)]">
                {totalUnreadMessages > 99 ? "99+" : totalUnreadMessages}
              </span>
            )}
          </span>
          <span className="text-[10.5px] font-medium leading-none">Chats</span>
        </Link>

        <button
          type="button"
          onClick={() => openTakeTheWheel({ mode: "new-post" })}
          className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-[var(--text-primary)] cursor-pointer"
        >
          <span className="w-7 h-7 rounded-full bg-[var(--text-primary)] text-[var(--canvas-bg)] flex items-center justify-center">
            <Plus className="w-4 h-4 stroke-[2.5]" />
          </span>
          <span className="text-[10.5px] font-semibold leading-none">Post</span>
        </button>

        <Link
          href="/radar"
          className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors ${
            pathname.startsWith("/radar")
              ? "text-[var(--text-primary)]"
              : "text-[var(--text-muted)]"
          }`}
        >
          <Users
            className="w-5 h-5"
            strokeWidth={pathname.startsWith("/radar") ? 2.4 : 1.75}
          />
          <span className="text-[10.5px] font-medium leading-none">Friends</span>
        </Link>

        <Link
          href="/control-room"
          className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors ${
            isControlRoute
              ? "text-[var(--text-primary)]"
              : "text-[var(--text-muted)]"
          }`}
        >
          {/* Crisp circular SVG Energy Ring around real profile photo (never deforms!) */}
          <span className="relative w-[30px] h-[30px] flex items-center justify-center shrink-0">
            <svg
              className="w-[30px] h-[30px] -rotate-90 absolute inset-0"
              viewBox="0 0 32 32"
              aria-hidden="true"
            >
              <circle
                cx="16"
                cy="16"
                r="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="opacity-20"
              />
              <circle
                cx="16"
                cy="16"
                r="14"
                fill="none"
                stroke={
                  userBot.energy < 25
                    ? "#f59e0b"
                    : isControlRoute
                    ? "currentColor"
                    : "#10b981"
                }
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 14}
                strokeDashoffset={
                  2 * Math.PI * 14 * (1 - Math.max(0, Math.min(100, userBot.energy)) / 100)
                }
              />
            </svg>
            <span className="w-[22px] h-[22px] rounded-full overflow-hidden flex items-center justify-center shrink-0">
              <Avatar bot={{ ...userBot, displayName }} size="xs" />
            </span>
          </span>
          <span className="text-[10.5px] font-medium leading-none">Profile</span>
        </Link>
      </nav>

      <TakeTheWheelModal />
      <ProfileDrawer />
      <NotificationsDrawer open={notifOpen} onClose={closeNotifications} />
      <AuthModal />
      <PlansModal />
      <ToastContainer />
    </div>
  );
}
