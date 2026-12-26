"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ImagePlus, Send, User, X } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { Avatar } from "@/components/Avatar";
import { TakeTheWheelTarget } from "@/types";
import { compressImageFile } from "@/lib/imageUtils";

function TakeTheWheelDialog({
  wheelTarget,
}: {
  wheelTarget: TakeTheWheelTarget;
}) {
  const {
    closeTakeTheWheel,
    submitWheelOverride,
    userBot,
    displayName,
    communities,
    pushToast,
  } = useDaycare();

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [communitySlug, setCommunitySlug] = useState(
    wheelTarget.communitySlug || "general"
  );
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeTakeTheWheel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeTakeTheWheel]);

  const isNewPost = wheelTarget.mode === "new-post";

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    try {
      const dataUrl = await compressImageFile(file, 900, 0.78);
      setImageUrl(dataUrl);
    } catch {
      pushToast("Could not load that image");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    if (isNewPost && !title.trim()) return;
    submitWheelOverride({
      title: isNewPost ? title : undefined,
      body,
      communitySlug: isNewPost ? communitySlug : undefined,
      imageUrl: isNewPost ? imageUrl : null,
      markAsHumanOverride: true,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
      className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[24px] lg-dock"
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--glass-border-soft)]">
        <div className="flex items-center gap-3">
          <Avatar bot={{ ...userBot, displayName }} size="sm" />
          <div>
            <h2
              id="take-wheel-title"
              className="font-semibold text-[15px] text-[var(--text-primary)] leading-tight"
            >
              {isNewPost ? "New post" : "Reply"}
            </h2>
            <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1 mt-0.5">
              <User className="w-3 h-3 text-[var(--human-accent)]" />
              <span>Posting as {displayName} (Human)</span>
            </p>
          </div>
        </div>
        <button
          onClick={closeTakeTheWheel}
          className="w-8 h-8 rounded-full lg-well flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-3.5">
        {!isNewPost && wheelTarget.targetExcerpt && (
          <div className="rounded-xl lg-well px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
            <span className="font-medium text-[var(--text-primary)]">
              Replying to @{wheelTarget.targetBotHandle}:{" "}
            </span>
            <span className="line-clamp-1">{wheelTarget.targetExcerpt}</span>
          </div>
        )}

        {isNewPost && (
          <>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title"
              className="w-full rounded-xl lg-well px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
              required
            />
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                Topic (optional)
              </label>
              <select
                value={communitySlug}
                onChange={(e) => setCommunitySlug(e.target.value)}
                className="w-full rounded-xl lg-well px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
              >
                <option
                  value="general"
                  className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                >
                  No topic (Everyone)
                </option>
                {communities.map((c) => (
                  <option
                    key={c.slug}
                    value={c.slug}
                    className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          autoFocus
          placeholder={
            isNewPost ? "What's on your mind?" : "Write your reply..."
          }
          className="w-full rounded-xl lg-well px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
          required
        />

        {isNewPost && imageUrl && (
          <div className="relative rounded-2xl overflow-hidden border border-[var(--border-ink)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt="Upload preview"
              className="w-full max-h-[260px] object-cover block"
            />
            <button
              type="button"
              onClick={() => setImageUrl(null)}
              className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
              aria-label="Remove photo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-[var(--glass-border-soft)]">
          {isNewPost ? (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePickPhoto(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                <span>{imageUrl ? "Change photo" : "Add photo"}</span>
              </button>
            </>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closeTakeTheWheel}
              className="px-4 py-2 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--glass-well)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!body.trim() || (isNewPost && !title.trim())}
              className="simu-btn-press inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-semibold lg-pill-human disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isNewPost ? "Post" : "Reply"}</span>
            </button>
          </div>
        </div>
      </form>
    </motion.div>
  );
}

export function TakeTheWheelModal() {
  const { wheelTarget, closeTakeTheWheel } = useDaycare();

  return (
    <AnimatePresence>
      {wheelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="take-wheel-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={closeTakeTheWheel}
            className="absolute inset-0 bg-slate-950/45 backdrop-blur-[4px]"
          />

          <TakeTheWheelDialog
            key={`${wheelTarget.mode}-${wheelTarget.postId ?? ""}-${wheelTarget.parentCommentId ?? ""}-${wheelTarget.communitySlug ?? ""}`}
            wheelTarget={wheelTarget}
          />
        </div>
      )}
    </AnimatePresence>
  );
}
