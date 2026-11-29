// Where a customer came from, for the "Came from" line on each order. Pure, so the same rules are
// tested and used by the browser, the server and the admin. Only the kind of visit is kept (for
// example "instagram", "ad", the campaign name and the referring site's name). Nothing identifies the
// person, and it travels only with an order they choose to place.

export interface TrafficSource {
  /** For example "instagram", "google", "whatsapp" or another site's name. */
  source: string;
  /** For example "ad", "social", "organic", "referral" or "app". */
  medium: string;
  /** The campaign name from a labelled link, or empty. */
  campaign: string;
  /** The host name of the page that linked here, or empty. Never a full address. */
  referrer: string;
}

export interface Touch extends TrafficSource {
  /** A weak touch (only the app's browser gives it away) never replaces a clearer one already saved. */
  weak: boolean;
}

export const sourceStorageKey = "vegora-source-v1";
/** How long a visit is remembered on the customer's phone. */
export const sourceKeepDays = 30;

const clean = (value: unknown, max: number): string =>
  typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";

/** Checks what a browser sent with an order. Returns null when there is nothing usable. Never throws. */
export function parseTrafficSource(input: unknown): TrafficSource | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const value = input as Record<string, unknown>;
  const source = clean(value.source, 60).toLowerCase();
  if (!source) return null;
  return {
    source, medium: clean(value.medium, 40).toLowerCase(), campaign: clean(value.campaign, 80),
    referrer: clean(value.referrer, 100).toLowerCase(),
  };
}

const isHost = (host: string, name: string) => host === name || host.endsWith(`.${name}`);

/** Sites that send visitors, recognised from the referring host name. */
function fromHost(host: string): { source: string; medium: string } {
  if (isHost(host, "instagram.com")) return { source: "instagram", medium: "social" };
  if (isHost(host, "facebook.com") || isHost(host, "fb.com") || isHost(host, "fb.me")) return { source: "facebook", medium: "social" };
  if (isHost(host, "messenger.com")) return { source: "messenger", medium: "social" };
  if (isHost(host, "whatsapp.com") || isHost(host, "wa.me")) return { source: "whatsapp", medium: "social" };
  if (isHost(host, "tiktok.com")) return { source: "tiktok", medium: "social" };
  if (host === "t.co" || isHost(host, "twitter.com") || isHost(host, "x.com")) return { source: "x", medium: "social" };
  if (/(^|\.)google\.[a-z.]{2,6}$/.test(host)) return { source: "google", medium: "organic" };
  if (isHost(host, "bing.com")) return { source: "bing", medium: "organic" };
  if (isHost(host, "youtube.com") || host === "youtu.be") return { source: "youtube", medium: "social" };
  return { source: host.replace(/^www\./, ""), medium: "referral" };
}

/** Apps open links in their own browser, which says which app it is even when nothing else does. */
function fromApp(userAgent: string): string | null {
  if (/Instagram/i.test(userAgent)) return "instagram";
  if (/FBAN|FBAV|FB_IAB/.test(userAgent)) return "facebook";
  if (/musical_ly|BytedanceWebview|trill_/i.test(userAgent)) return "tiktok";
  return null;
}

/**
 * What this landing tells us about where the visitor came from, or null when it tells us nothing new:
 * a direct visit, moving around the shop, or coming back from the payment page.
 */
export function readTouch(visit: { url: string; referrer: string; userAgent: string }): Touch | null {
  let page: URL;
  try { page = new URL(visit.url); } catch { return null; }
  let referrer = "";
  try { referrer = visit.referrer ? new URL(visit.referrer).hostname.toLowerCase() : ""; } catch { referrer = ""; }
  const own = page.hostname.toLowerCase().replace(/^www\./, "");
  // Coming back from Paystack, or from another page of the shop, is not a new way in.
  if (referrer && (isHost(referrer, "paystack.com") || isHost(referrer, "paystack.co") || referrer.replace(/^www\./, "") === own)) return null;
  const params = page.searchParams;
  const touch = (source: string, medium: string, campaign = "", weak = false): Touch | null => {
    const parsed = parseTrafficSource({ source, medium, campaign, referrer });
    return parsed ? { ...parsed, weak } : null;
  };

  // A labelled link says exactly what it is.
  const labelled = clean(params.get("utm_source"), 60);
  if (labelled) return touch(labelled, params.get("utm_medium") ?? "", params.get("utm_campaign") ?? "");
  // Google and TikTok add these only to their adverts.
  if (params.get("gclid") || params.get("gbraid") || params.get("wbraid")) return touch("google", "ad");
  if (params.get("ttclid")) return touch("tiktok", "ad");
  if (referrer) { const known = fromHost(referrer); return touch(known.source, known.medium); }
  // Meta adds fbclid to every outgoing link, advert or not, so by itself it only says "Facebook or Instagram".
  const app = fromApp(visit.userAgent);
  if (params.get("fbclid")) return touch(app === "instagram" ? "instagram" : "facebook", "social");
  return app ? touch(app, "app", "", true) : null;
}

/** Which touch to keep: the newest clear one wins; a weak one only fills an empty or expired slot. */
export function nextSavedSource(
  saved: { touch: TrafficSource; at: number } | null, touch: Touch | null, now: number,
): { touch: TrafficSource; at: number } | null {
  const current = saved && now - saved.at < sourceKeepDays * 86_400_000 && now >= saved.at - 60_000 ? saved : null;
  if (!touch || (touch.weak && current)) return current;
  const { weak: _weak, ...kept } = touch;
  void _weak;
  return { touch: kept, at: now };
}

/** Reads the saved record defensively: anything odd counts as nothing saved. */
export function readSavedRecord(raw: string | null): { touch: TrafficSource; at: number } | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { touch?: unknown; at?: unknown };
    const touch = parseTrafficSource(value?.touch);
    return touch && typeof value.at === "number" && Number.isFinite(value.at) ? { touch, at: value.at } : null;
  } catch { return null; }
}

const names: Record<string, string> = {
  instagram: "Instagram", ig: "Instagram", facebook: "Facebook", fb: "Facebook", meta: "Meta", msg: "Messenger", messenger: "Messenger",
  an: "Meta partner apps", whatsapp: "WhatsApp", google: "Google", bing: "Bing", tiktok: "TikTok", x: "X (Twitter)", twitter: "X (Twitter)", youtube: "YouTube",
};

const paidMedium = /^(ad|ads|paid|cpc|ppc|paid[-_ ]?social|display)$/;

/**
 * The short name for reports, for example "Instagram ad" or "Google search". `null` means a new order
 * with no known source; `undefined` means an order from before this was recorded.
 */
export function sourceChannel(source: TrafficSource | null | undefined): string {
  if (source === undefined) return "Not recorded";
  if (source === null) return "Direct or unknown";
  const name = names[source.source] ?? source.source.charAt(0).toUpperCase() + source.source.slice(1);
  if (paidMedium.test(source.medium)) return `${name} ad`;
  if ((source.source === "google" || source.source === "bing") && source.medium === "organic") return `${name} search`;
  return name;
}

/** The line shown on an order: the channel, and the campaign when the link had one. */
export function sourceLabel(source: TrafficSource | null | undefined): string {
  const channel = sourceChannel(source);
  return source?.campaign ? `${channel} · ${source.campaign}` : channel;
}
