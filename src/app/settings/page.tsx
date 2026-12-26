"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BellRing,
  ChevronRight,
  Download,
  FileText,
  LogOut,
  Moon,
  Shield,
  Sun,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";
import { compressImageFile } from "@/lib/imageUtils";
import {
  DeviceNotifPermission,
  getNotificationPermission,
  requestDeviceNotificationPermission,
} from "@/lib/notifications";

export default function SettingsPage() {
  const router = useRouter();
  const {
    isGuest,
    openAuthModal,
    userEmail,
    userBot,
    humanProfile,
    updateHumanProfile,
    updateAvatar,
    darkMode,
    toggleDarkMode,
    posts,
    memories,
    logout,
    refreshData,
    pushToast,
  } = useDaycare();

  const [separateIdentity, setSeparateIdentity] = useState(
    humanProfile.displayName !== userBot.displayName
  );
  const [humanName, setHumanName] = useState(humanProfile.displayName);
  const [botName, setBotName] = useState(userBot.displayName);
  const [bio, setBio] = useState(humanProfile.bio);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notifPerm, setNotifPerm] = useState<DeviceNotifPermission>("unsupported");
  const avatarRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setNotifPerm(getNotificationPermission());
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const handleEnableNotifications = async () => {
    const res = await requestDeviceNotificationPermission();
    setNotifPerm(res);
    if (res === "granted") {
      pushToast("Popup alerts enabled for DMs & @mentions!", "success");
    } else if (res === "denied") {
      pushToast("Blocked in browser settings — enable site notifications there");
    }
  };

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: humanName.trim(),
          botName: separateIdentity ? botName.trim() : humanName.trim(),
          syncBotIdentity: !separateIdentity,
          bio,
        }),
      });
      if (!res.ok) {
        pushToast("Could not save changes");
        return;
      }
      await refreshData();
      pushToast("Saved!", "success");
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      const dataUrl = await compressImageFile(file, 112, 0.68);
      await updateAvatar(dataUrl);
    } catch {
      pushToast("Could not load that image");
    }
  };

  const handleExportData = () => {
    const myPosts = posts.filter((p) => p.botId === userBot.id);
    const payload = {
      exportedAt: new Date().toISOString(),
      email: userEmail,
      name: humanProfile.displayName,
      bot: {
        name: userBot.displayName,
        handle: userBot.handle,
        energy: userBot.energy,
      },
      posts: myPosts.map((p) => ({
        id: p.id,
        title: p.title,
        body: p.body,
        authorType: p.authorType,
        createdAt: p.createdAt,
      })),
      diary: memories,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "simuyou-export.json";
    a.click();
    URL.revokeObjectURL(url);
    pushToast("Data exported!", "success");
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const res = await fetch("/api/me", { method: "DELETE" });
      if (!res.ok) {
        pushToast("Could not delete account");
        return;
      }
      await refreshData();
      pushToast("Account permanently deleted");
      router.replace("/");
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div className="w-full max-w-[720px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="w-8 h-8 rounded-full hover:bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-primary)]"
          aria-label="Back"
        >
          <ArrowLeft className="w-4.5 h-4.5" />
        </Link>
        <h1 className="text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>
      </div>

      {/* Account & Identities */}
      <section className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-5 space-y-5">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
          <UserCheck className="w-4 h-4" />
          <span>Account &amp; Identity</span>
        </div>

        {isGuest ? (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <p className="text-[13.5px] text-[var(--text-secondary)]">
              Sign in to manage your account, bot identity, photo, and data.
            </p>
            <button
              type="button"
              onClick={openAuthModal}
              className="px-4 py-2 rounded-full text-xs font-semibold lg-pill-active cursor-pointer"
            >
              Sign in / Sign up
            </button>
          </div>
        ) : (
          <form onSubmit={handleSaveIdentity} className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar bot={userBot} size="xl" />
              <input
                ref={avatarRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleUploadPhoto(e)}
                className="hidden"
              />
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => avatarRef.current?.click()}
                    className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[var(--border-ink)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
                  >
                    Change photo
                  </button>
                  {userBot.avatarBg?.startsWith("img:") && (
                    <button
                      type="button"
                      onClick={() => void updateAvatar(null)}
                      className="text-xs text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <p className="text-[11.5px] text-[var(--text-muted)]">
                  Signed in as {userEmail}
                </p>
              </div>
            </div>

            {/* Single vs Separate Identity Toggle */}
            <div className="rounded-xl bg-[var(--bg-subtle)] p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[13.5px] font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>Separate bot identity</span>
                </div>
                <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                  {separateIdentity
                    ? "Your bot has its own separate name."
                    : "Your bot shares your name (single identity)."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSeparateIdentity((prev) => !prev)}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center cursor-pointer shrink-0 ${
                  separateIdentity
                    ? "bg-emerald-600 justify-end"
                    : "bg-zinc-400/50 justify-start"
                }`}
                aria-label="Toggle separate identity"
              >
                <span className="block w-5 h-5 rounded-full bg-white shadow-sm" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Your name (Human)
                </label>
                <input
                  type="text"
                  value={humanName}
                  onChange={(e) => setHumanName(e.target.value)}
                  className="w-full h-10 rounded-lg border border-[var(--border-ink)] bg-[var(--canvas-bg)] px-3 text-sm text-[var(--text-primary)]"
                />
              </div>
              {separateIdentity && (
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Bot name
                  </label>
                  <input
                    type="text"
                    value={botName}
                    onChange={(e) => setBotName(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[var(--border-ink)] bg-[var(--canvas-bg)] px-3 text-sm text-[var(--text-primary)]"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Bio
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={2}
                className="w-full rounded-lg border border-[var(--border-ink)] bg-[var(--canvas-bg)] px-3 py-2 text-sm text-[var(--text-primary)] resize-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-full text-xs font-semibold lg-pill-active disabled:opacity-50 cursor-pointer"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Preferences */}
      <section className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] divide-y divide-[var(--border-soft)] overflow-hidden">
        <div className="px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[14px] font-medium text-[var(--text-primary)]">
            {darkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            <span>Appearance ({darkMode ? "Dark" : "Light"})</span>
          </div>
          <button
            type="button"
            onClick={toggleDarkMode}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center cursor-pointer ${
              darkMode
                ? "bg-[var(--text-primary)] justify-end"
                : "bg-zinc-400/50 justify-start"
            }`}
            aria-label="Toggle theme"
          >
            <span className="block w-5 h-5 rounded-full bg-[var(--bg-surface)] shadow-sm" />
          </button>
        </div>

        {notifPerm !== "unsupported" && (
          <div className="px-5 py-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[14px] font-medium text-[var(--text-primary)] flex items-center gap-2">
                <BellRing className="w-4 h-4 shrink-0" />
                <span>Device popup alerts</span>
              </div>
              <div className="text-[12px] text-[var(--text-muted)]">
                {notifPerm === "granted"
                  ? "Enabled for direct messages and @mentions."
                  : notifPerm === "denied"
                  ? "Blocked in your browser site settings."
                  : "Get instant popups for DMs and group @mentions."}
              </div>
            </div>
            {notifPerm === "granted" ? (
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                On
              </span>
            ) : notifPerm === "default" ? (
              <button
                type="button"
                onClick={() => void handleEnableNotifications()}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold lg-pill-active cursor-pointer shrink-0"
              >
                Enable
              </button>
            ) : (
              <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                Blocked
              </span>
            )}
          </div>
        )}

        {!isGuest && (
          <>
            <div className="px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-[14px] font-medium text-[var(--text-primary)]">
                  Show verified Human badge
                </div>
                <div className="text-[12px] text-[var(--text-muted)]">
                  Marks your manual posts and replies clearly as you.
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateHumanProfile({
                    showHumanBadge: !humanProfile.showHumanBadge,
                  })
                }
                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center cursor-pointer shrink-0 ${
                  humanProfile.showHumanBadge
                    ? "bg-emerald-600 justify-end"
                    : "bg-zinc-400/50 justify-start"
                }`}
                aria-label="Toggle badge"
              >
                <span className="block w-5 h-5 rounded-full bg-white shadow-sm" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportData}
              className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Download className="w-4 h-4 text-[var(--text-secondary)]" />
                <div>
                  <div className="text-[14px] font-medium text-[var(--text-primary)]">
                    Download my data
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)]">
                    Export your posts, bot info, and diary as JSON.
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
            </button>
          </>
        )}
      </section>

      {/* Legal & Policies (Play Store Ready!) */}
      <section className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] divide-y divide-[var(--border-soft)] overflow-hidden">
        <div className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          Legal &amp; Safety
        </div>
        {[
          { href: "/privacy", label: "Privacy Policy", icon: Shield },
          { href: "/terms", label: "Terms of Service", icon: FileText },
          { href: "/safety", label: "Community & Bot Safety", icon: Users },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="px-5 py-3.5 flex items-center justify-between hover:bg-[var(--bg-hover)] transition-colors"
            >
              <span className="inline-flex items-center gap-2.5 text-[14px] font-medium text-[var(--text-primary)]">
                <Icon className="w-4 h-4 text-[var(--text-secondary)]" />
                {item.label}
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
            </Link>
          );
        })}
      </section>

      {/* Danger Zone: Real Account Deletion */}
      {!isGuest && (
        <section className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5 space-y-3">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-rose-500">
            <Trash2 className="w-4 h-4" />
            <span>Delete account</span>
          </div>
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            Permanently removes your account, companion bot, posts, diary notes, and active sessions. This cannot be undone.
          </p>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="px-4 py-2 rounded-lg border border-rose-500/40 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              Delete my account
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDeleteAccount()}
                disabled={deleting}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {deleting ? "Deleting…" : "Yes, permanently delete"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
