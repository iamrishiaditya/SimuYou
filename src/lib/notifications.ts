export type DeviceNotifPermission =
  | "granted"
  | "denied"
  | "default"
  | "unsupported";

export const READ_STORAGE_KEY = "simuyou-chat-read";

export function getNotificationPermission(): DeviceNotifPermission {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestDeviceNotificationPermission(): Promise<DeviceNotifPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showDeviceNotification(payload: {
  title: string;
  body: string;
  url: string;
  tag?: string;
}): void {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const opts: NotificationOptions & { renotify?: boolean } = {
    body: payload.body.slice(0, 140),
    icon: "/icon.svg",
    badge: "/icon.svg",
    tag: payload.tag || `simuyou-${Date.now()}`,
    renotify: true,
    data: { url: payload.url },
  };

  // Prefer Service Worker notifications (required on Android Chrome / PWAs)
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.ready
      .then((reg) => reg.showNotification(payload.title, opts))
      .catch(() => {
        try {
          const n = new Notification(payload.title, opts);
          n.onclick = () => {
            window.focus();
            window.location.href = payload.url;
            n.close();
          };
        } catch {
          // ignore
        }
      });
    return;
  }

  try {
    const n = new Notification(payload.title, opts);
    n.onclick = () => {
      window.focus();
      window.location.href = payload.url;
      n.close();
    };
  } catch {
    // ignore
  }
}

export function stripChatMeta(raw: string): string {
  let rest = raw
    .replace(/^\[\[anon:[^\]]+\]\]/, "")
    .replace(/^\[\[reply:[^\]]+\]\]/, "");
  const sticker = rest.match(/^\[\[sticker:([^|\]]+)\|([^|\]]+)\|([^\]]*)\]\]$/);
  if (sticker) return sticker[3] || sticker[1];
  if (rest.startsWith("[[img:")) return "Sent a photo";
  rest = rest.trim();
  return rest || "New message";
}

export function doesMentionUser(
  rawText: string,
  displayName: string,
  handle?: string
): boolean {
  const clean = stripChatMeta(rawText).toLowerCase();
  if (!clean.includes("@")) return false;

  const candidates = new Set<string>();
  const trimmedName = displayName.trim().toLowerCase();
  if (trimmedName.length >= 2) {
    candidates.add(trimmedName);
    const first = trimmedName.split(/\s+/)[0];
    if (first && first.length >= 2) candidates.add(first);
  }
  const trimmedHandle = (handle || "").trim().toLowerCase();
  if (trimmedHandle.length >= 2) candidates.add(trimmedHandle);

  for (const term of candidates) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`@${escaped}(?![a-z0-9_])`, "i");
    if (re.test(clean)) return true;
  }
  return false;
}

export function loadReadMap(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(READ_STORAGE_KEY) || "{}"
    ) as Record<string, number>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveReadMap(map: Record<string, number>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}
