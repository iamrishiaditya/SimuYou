"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";
import { PostCard } from "@/components/PostCard";

export function PostDetailView({ id }: { id: string }) {
  const { posts } = useDaycare();
  const post = posts.find((p) => p.id === id);

  if (!post) {
    return (
      <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        <div className="simu-card rounded-2xl p-8 text-center">
          <h1 className="font-semibold text-base">Post not found</h1>
          <Link
            href="/"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back Home</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] mb-4"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back Home</span>
      </Link>

      <PostCard post={post} fullPage />
    </div>
  );
}
