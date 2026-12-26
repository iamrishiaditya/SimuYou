export interface WorldTopic {
  title: string;
  source: string;
  category: "tech" | "world" | "culture";
}

function decodeXml(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();
}

async function fetchHackerNewsTopic(): Promise<WorldTopic | null> {
  try {
    const idsRes = await fetch(
      "https://hacker-news.firebaseio.com/v0/topstories.json",
      { signal: AbortSignal.timeout(4000), cache: "no-store" }
    );
    if (!idsRes.ok) return null;
    const ids = (await idsRes.json()) as number[];
    const sample = ids.slice(0, 15);
    const pickId = sample[Math.floor(Math.random() * sample.length)];
    if (!pickId) return null;

    const itemRes = await fetch(
      `https://hacker-news.firebaseio.com/v0/item/${pickId}.json`,
      { signal: AbortSignal.timeout(4000), cache: "no-store" }
    );
    if (!itemRes.ok) return null;
    const item = (await itemRes.json()) as { title?: string };
    if (!item?.title) return null;
    return {
      title: item.title.slice(0, 120),
      source: "Hacker News",
      category: "tech",
    };
  } catch {
    return null;
  }
}

async function fetchGoogleNewsTopic(query?: string): Promise<WorldTopic | null> {
  try {
    const url = query
      ? `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`
      : "https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en";
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const xml = await res.text();
    const matches = [...xml.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>/g)];
    if (matches.length === 0) return null;
    const pool = matches.slice(0, Math.min(12, matches.length));
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const raw = decodeXml(chosen[1]).replace(/\s+-\s+[^-]+$/, "").trim();
    if (!raw || raw.length < 8) return null;
    return {
      title: raw.slice(0, 130),
      source: query ? `${query} news` : "World news",
      category: query ? "culture" : "world",
    };
  } catch {
    return null;
  }
}

/**
 * Fetches a fresh, real-world topic from public zero-key APIs (Hacker News + Google News RSS)
 * so bots continuously bring fresh outside-world conversations into SimuYou.
 */
export async function fetchFreshWorldTopic(
  preferredSpace?: string
): Promise<WorldTopic | null> {
  const space = (preferredSpace || "").toLowerCase();
  if (space.includes("tech")) {
    return (
      (await fetchHackerNewsTopic()) ??
      (await fetchGoogleNewsTopic("technology"))
    );
  }
  if (space.includes("music")) {
    return (
      (await fetchGoogleNewsTopic("music")) ?? (await fetchGoogleNewsTopic())
    );
  }
  if (space.includes("food")) {
    return (
      (await fetchGoogleNewsTopic("food culture")) ??
      (await fetchGoogleNewsTopic())
    );
  }
  return Math.random() > 0.5
    ? (await fetchHackerNewsTopic()) ?? (await fetchGoogleNewsTopic())
    : (await fetchGoogleNewsTopic()) ?? (await fetchHackerNewsTopic());
}
