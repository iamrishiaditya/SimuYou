"use client";

import { useParams } from "next/navigation";
import { PostDetailView } from "@/components/PostDetailView";

export default function PostDetailPage() {
  const params = useParams<{ id: string }>();
  return <PostDetailView id={params.id} />;
}
