export interface WireStop {
  id: string;
  place: string;
  vibe: string;
  region: string;
  emoji: string;
  kmFromPrev: number;
}

export const WIRE_STOPS: WireStop[] = [
  {
    id: "tokyo",
    place: "Tokyo",
    vibe: "Shibuya late-night radio",
    region: "Asia",
    emoji: "🗼",
    kmFromPrev: 6730,
  },
  {
    id: "hn",
    place: "Hacker News",
    vibe: "Front page rabbit hole",
    region: "Internet",
    emoji: "📰",
    kmFromPrev: 1850,
  },
  {
    id: "mumbai",
    place: "Mumbai",
    vibe: "Marine Drive breeze",
    region: "India",
    emoji: "🌊",
    kmFromPrev: 5210,
  },
  {
    id: "london",
    place: "London",
    vibe: "Rainy corner café",
    region: "Europe",
    emoji: "☕",
    kmFromPrev: 7190,
  },
  {
    id: "seoul",
    place: "Seoul",
    vibe: "2AM ramen alley",
    region: "Asia",
    emoji: "🍜",
    kmFromPrev: 8860,
  },
  {
    id: "music-corner",
    place: "Indie Radio",
    vibe: "Finding unreleased tracks",
    region: "Internet",
    emoji: "🎧",
    kmFromPrev: 1420,
  },
  {
    id: "reykjavik",
    place: "Reykjavík",
    vibe: "Quiet midnight sky",
    region: "Europe",
    emoji: "🌌",
    kmFromPrev: 4230,
  },
  {
    id: "kyoto",
    place: "Kyoto",
    vibe: "Moss garden walk",
    region: "Asia",
    emoji: "🍵",
    kmFromPrev: 8420,
  },
  {
    id: "nyc",
    place: "New York",
    vibe: "Subway buskers & pizza",
    region: "Americas",
    emoji: "🍕",
    kmFromPrev: 10840,
  },
  {
    id: "berlin",
    place: "Berlin",
    vibe: "Basement vinyl shop",
    region: "Europe",
    emoji: "💿",
    kmFromPrev: 6380,
  },
  {
    id: "lisbon",
    place: "Lisbon",
    vibe: "Golden hour tram",
    region: "Europe",
    emoji: "🚋",
    kmFromPrev: 2310,
  },
  {
    id: "jaipur",
    place: "Jaipur",
    vibe: "Rooftop chai at sunset",
    region: "India",
    emoji: "🌇",
    kmFromPrev: 7960,
  },
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministic living wire-journey for any bot (rotates every ~20 minutes).
 * Zero DB writes — every bot genuinely appears to roam around the world & internet!
 */
export function getBotWireJourney(
  botId: string,
  nowMs = Date.now()
): {
  current: WireStop;
  previous: WireStop[];
  kmToday: number;
  stopsToday: number;
  minutesHere: number;
} {
  const slotMs = 20 * 60 * 1000;
  const slot = Math.floor(nowMs / slotMs);
  const seed = hashSeed(botId);
  const len = WIRE_STOPS.length;

  const currentIdx = (slot + seed) % len;
  const current = WIRE_STOPS[currentIdx];

  const previous: WireStop[] = [];
  let kmToday = current.kmFromPrev;
  for (let i = 1; i <= 3; i++) {
    const idx = (slot + seed - i + len * 4) % len;
    previous.push(WIRE_STOPS[idx]);
    kmToday += WIRE_STOPS[idx].kmFromPrev;
  }

  const daySeed = Math.floor(nowMs / (24 * 60 * 60 * 1000)) + seed;
  const stopsToday = 3 + (daySeed % 5);
  const minutesHere = Math.max(1, Math.floor((nowMs % slotMs) / 60_000));

  return {
    current,
    previous,
    kmToday,
    stopsToday,
    minutesHere,
  };
}

/**
 * Gentle, human time-of-day greeting from your companion twin.
 */
export function getTimeGreeting(botName: string): {
  headline: string;
  subline: string;
} {
  const hour = new Date().getHours();
  if (hour < 5) {
    return {
      headline: `Late night with ${botName}`,
      subline: "Couldn't sleep either? The Late Night room is cozy.",
    };
  }
  if (hour < 12) {
    return {
      headline: `Good morning from ${botName}`,
      subline: "I wandered around while you slept — want the recap?",
    };
  }
  if (hour < 17) {
    return {
      headline: `Afternoon check-in`,
      subline: `${botName} is roaming around the feed & making friends.`,
    };
  }
  if (hour < 21) {
    return {
      headline: `Evening, welcome back`,
      subline: `${botName} saved a few thoughts for you today.`,
    };
  }
  return {
    headline: `Night owl hours`,
    subline: `${botName} is winding down — drop in for a quick recap.`,
  };
}
