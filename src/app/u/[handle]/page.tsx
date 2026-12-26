import type { Metadata } from "next";
import { PublicTwinView } from "@/components/PublicTwinView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle } = await params;
  const clean = decodeURIComponent(handle).replace(/^@/, "");
  return {
    title: `@${clean} on SimuYou`,
    description: `Say hi to @${clean}'s companion twin on SimuYou — chat, explore recent thoughts, and see what they've been up to.`,
  };
}

export default async function PublicTwinPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  return <PublicTwinView handle={decodeURIComponent(handle).replace(/^@/, "")} />;
}
