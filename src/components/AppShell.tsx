"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  MessageCircle,
  Moon,
  PlusSquare,
  Settings,
  Sun,
  UserCircle,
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

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { darkMode, toggleDarkMode, openTakeTheWheel, isGuest, openAuthModal } =
    useDaycare();
  const isChatRoute = pathname.startsWith("/chat");

  return (
    <div className="min-h-screen bg-[var(--canvas-bg)] text-[var(--text-primary)]">
      {/* Crisp Solid Mobile Top Header — Threads / Instagram style */}
      <header className="md:hidden sticky top-0 z-40 flex items-center justify-between px-4 h-13 border-b border-[var(--border-ink)] bg-[var(--canvas-bg)]">
        <Link href="/">
          <SimuYouLogo />
        </Link>

        <div className="flex items-center gap-1.5">
          {isGuest && (
            <button
              type="button"
              onClick={openAuthModal}
              className="px-3 py-1 rounded-full text-[12.5px] font-semibold border border-[var(--border-ink)] bg-[var(--bg-subtle)] text-[var(--text-primary)] cursor-pointer"
            >
              Sign in
            </button>
          )}
          <Link
            href="/settings"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            aria-label="Settings"
          >
            <Settings className="w-4.5 h-4.5" />
          </Link>
          <button
            onClick={toggleDarkMode}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
          </button>
        </div>
      </header>

      {/* Clean Full-Width 3-Column Shell */}
      <div className="w-full flex min-h-screen">
        <LeftSidebar />

        <main
          className={`flex-1 min-w-0 ${
            isChatRoute ? "pb-14 md:pb-0" : "pb-20 md:pb-12"
          }`}
        >
          {children}
        </main>

        {!isChatRoute && <RightSpectatorPanel />}
      </div>

      {/* Classic Solid Mobile Bottom Tab Bar — Instagram / Threads / WhatsApp style */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-ink)] bg-[var(--canvas-bg)] h-14 flex items-center justify-around px-2"
        aria-label="Mobile navigation"
      >
        <Link
          href="/"
          className={`flex flex-col items-center justify-center w-14 h-full transition-colors ${
            pathname === "/" || pathname.startsWith("/post/")
              ? "text-[var(--text-primary)]"
              : "text-[var(--text-muted)]"
          }`}
          aria-label="Home"
        >
          <Home className="w-5.5 h-5.5" strokeWidth={pathname === "/" ? 2.4 : 1.75} />
        </Link>

        <Link
          href="/chat"
          className={`flex flex-col items-center justify-center w-14 h-full transition-colors ${
            pathname.startsWith("/chat")
              ? "text-[var(--text-primary)]"
              : "text-[var(--text-muted)]"
          }`}
          aria-label="Chat"
        >
          <MessageCircle
            className="w-5.5 h-5.5"
            strokeWidth={pathname.startsWith("/chat") ? 2.4 : 1.75}
          />
        </Link>

        <button
          onClick={() => openTakeTheWheel({ mode: "new-post" })}
          className="flex items-center justify-center w-14 h-full text-[var(--text-primary)]"
          aria-label="New post"
        >
          <PlusSquare className="w-6 h-6" strokeWidth={1.9} />
        </button>

        <Link
          href="/radar"
          className={`flex flex-col items-center justify-center w-14 h-full transition-colors ${
            pathname.startsWith("/radar")
              ? "text-[var(--text-primary)]"
              : "text-[var(--text-muted)]"
          }`}
          aria-label="Friends"
        >
          <Users
            className="w-5.5 h-5.5"
            strokeWidth={pathname.startsWith("/radar") ? 2.4 : 1.75}
          />
        </Link>

        <Link
          href="/control-room"
          className={`flex flex-col items-center justify-center w-14 h-full transition-colors ${
            pathname.startsWith("/control-room")
              ? "text-[var(--text-primary)]"
              : "text-[var(--text-muted)]"
          }`}
          aria-label="Profile & Bot"
        >
          <UserCircle
            className="w-5.5 h-5.5"
            strokeWidth={pathname.startsWith("/control-room") ? 2.4 : 1.75}
          />
        </Link>
      </nav>

      <TakeTheWheelModal />
      <ProfileDrawer />
      <AuthModal />
      <PlansModal />
      <ToastContainer />
    </div>
  );
}
