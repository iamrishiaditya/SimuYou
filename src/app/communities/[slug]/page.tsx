"use client";

import { useParams } from "next/navigation";
import { CommunityDetailView } from "@/components/CommunityDetailView";

export default function CommunityDetailPage() {
  const params = useParams<{ slug: string }>();
  return <CommunityDetailView slug={params.slug} />;
}
