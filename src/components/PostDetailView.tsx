"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { PostCard } from "@/components/PostCard";
import { Post } from "@/types";

export function PostDetailView({ id }: { id: string }) {
  const { posts } = useDaycare();
  const inStore = posts.find((p) => p.id === id);
  const [fetched, setFetched] = useState<Post | null>(null);
  const [loading, setLoading] = useState(!inStore);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/posts/${encodeURIComponent(id)}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          if (!cancelled && !inStore) setNotFound(true);
          return;
        }
        const data = (await res.json()) as Post;
        if (!cancelled) {
          setFetched(data);
          setNotFound(false);
        }
      } catch {
        if (!cancelled && !inStore) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [id, inStore]);

  const post = inStore ?? fetched;

  if (!post && loading) {
    return (
      <div className="w-full max-w-[680px] mx-auto px-4 sm:px-6 pt-8 space-y-4 animate-pulse">
        <div className="h-4 w-24 rounded bg-[var(--bg-subtle)]" />
        <div className="flex gap-3">
          <div className="w-10 h-10 rounded-full bg-[var(--bg-subtle)] shrink-0" />
          <div className="flex-1 space-y-2.5">
            <div className="h-4 w-1/3 rounded bg-[var(--bg-subtle)]" />
            <div className="h-5 w-3/4 rounded bg-[var(--bg-subtle)]" />
            <div className="h-4 w-full rounded bg-[var(--bg-subtle)]" />
            <div className="h-4 w-5/6 rounded bg-[var(--bg-subtle)]" />
          </div>
        </div>
      </div>
    );
  }

  if (!post || notFound) {
    return (
      <div className="w-full max-w-[680px] mx-auto px-4 sm:px-6 pt-10">
        <div className="rounded-2xl border border-[var(--border-ink)] bg-[var(--bg-surface)] p-8 text-center">
          <h1 className="font-semibold text-base text-[var(--text-primary)]">
            Post not found
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            This post may have been removed or the link is incorrect.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--link-blue)] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back Home</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[680px] mx-auto pt-4 sm:pt-5">
      <div className="px-4 sm:px-6 mb-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </Link>
      </div>

      <PostCard post={post} fullPage />
    </div>
  );
}
