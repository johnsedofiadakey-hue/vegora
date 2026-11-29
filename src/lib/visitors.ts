// Visitor numbers for the admin Insights screen, read from the shop's own Google Analytics
// (GA4) property. Google already counts the visitors, so this adds nothing to the shop's own
// database or to what a visitor's phone does. These are the pure rules, shared and tested.

import type { InsightsPeriod } from "./sales-insights.ts";

export interface VisitorReport {
  /** Different people (GA4 "active users"). */
  visitors: number;
  visits: number;
  pageViews: number;
  /** Where visits came from, biggest first. */
  sources: { label: string; visits: number }[];
}

export type VisitorProblem = "not_connected" | "no_access" | "api_off" | "unavailable";

/** GA4 property ids are plain numbers. The "G-…" code is the measurement id, which is a different thing. */
export function parsePropertyId(input: unknown): { id: string } | { error: string } {
  if (typeof input !== "string") return { error: "Type the Property ID" };
  const text = input.trim().replace(/^properties\//i, "").replace(/\s+/g, "");
  if (/^G-/i.test(text)) return { error: "That is the Measurement ID. The Property ID is a number only, found under Admin, then Property settings" };
  if (!/^[0-9]{6,15}$/.test(text)) return { error: "The Property ID is a number of 6 to 15 digits" };
  return { id: text };
}

const day = (time: Date) => time.toISOString().slice(0, 10);

/** The dates to ask Google for. Ghana keeps UTC all year, the same as the sales figures. */
export function visitorDateRange(period: InsightsPeriod, now = new Date()): { startDate: string; endDate: string } {
  if (period === "month") return { startDate: `${day(now).slice(0, 8)}01`, endDate: day(now) };
  const back = period === "today" ? 0 : period === "7d" ? 6 : 29;
  return { startDate: day(new Date(now.getTime() - back * 86_400_000)), endDate: day(now) };
}

/** The two questions asked of Google: the totals, and the visits by source. */
export function visitorRequests(period: InsightsPeriod, now = new Date()) {
  const dateRanges = [visitorDateRange(period, now)];
  return {
    totals: { dateRanges, metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "screenPageViews" }] },
    sources: {
      dateRanges, dimensions: [{ name: "sessionSourceMedium" }], metrics: [{ name: "sessions" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 8,
    },
  };
}

interface GaRow { dimensionValues?: { value?: unknown }[]; metricValues?: { value?: unknown }[] }
const rowsOf = (body: unknown): GaRow[] => {
  const rows = (body as { rows?: unknown } | null)?.rows;
  return Array.isArray(rows) ? rows as GaRow[] : [];
};
const number = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
};

/** "(direct) / (none)" and the like, in plain words. */
export function sourceName(value: string): string {
  const [source = "", medium = ""] = value.split("/").map((part) => part.trim());
  if (source === "(direct)") return "Typed the address or unknown";
  if (!source || source === "(not set)") return "Unknown";
  const names: Record<string, string> = {
    google: "Google", ig: "Instagram", instagram: "Instagram", "l.instagram.com": "Instagram", fb: "Facebook", facebook: "Facebook",
    "facebook.com": "Facebook", "m.facebook.com": "Facebook", "l.facebook.com": "Facebook", "lm.facebook.com": "Facebook", whatsapp: "WhatsApp", tiktok: "TikTok", bing: "Bing",
  };
  const name = names[source.toLowerCase()] ?? source;
  if (/^(ad|ads|paid|cpc|ppc|paid[-_ ]?social|display)$/i.test(medium)) return `${name} ad`;
  return medium === "organic" ? `${name} search` : name;
}

export function visitorReport(totals: unknown, sources: unknown): VisitorReport {
  const metrics = rowsOf(totals)[0]?.metricValues ?? [];
  // Different spellings of one source (for example Facebook's several addresses) are added together.
  const grouped = new Map<string, number>();
  for (const row of rowsOf(sources)) {
    const label = sourceName(String(row.dimensionValues?.[0]?.value ?? ""));
    grouped.set(label, (grouped.get(label) ?? 0) + number(row.metricValues?.[0]?.value));
  }
  return {
    visitors: number(metrics[0]?.value), visits: number(metrics[1]?.value), pageViews: number(metrics[2]?.value),
    sources: [...grouped].map(([label, visits]) => ({ label, visits })).filter((row) => row.visits > 0).sort((a, b) => b.visits - a.visits),
  };
}

/** What Google's refusal means for the owner. */
export function visitorProblem(status: number, body: string): VisitorProblem {
  if (/SERVICE_DISABLED|has not been used in project|it is disabled/i.test(body)) return "api_off";
  if (status === 401 || status === 403) return "no_access";
  if (status === 404 || status === 400) return "no_access";
  return "unavailable";
}
