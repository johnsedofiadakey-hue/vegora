import "server-only";

import type { InsightsPeriod } from "../sales-insights";
import { parsePropertyId, visitorProblem, visitorReport, visitorRequests, type VisitorProblem, type VisitorReport } from "../visitors";
import { storeDb } from "./firebase-admin";
import { HttpError } from "./http";
import { forgetMemo, memo } from "./memo";

const settingsRef = () => storeDb().collection("settings").doc("analytics");
// The site's own service account, read from the platform. Google Analytics is asked in its name.
const tokenUrl = "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token?scopes=https://www.googleapis.com/auth/analytics.readonly";

/** The address the owner adds as a Viewer in Google Analytics. */
export function analyticsReaderEmail(): string {
  return `firebase-app-hosting-compute@${process.env.FIREBASE_PROJECT_ID ?? ""}.iam.gserviceaccount.com`;
}

async function propertyId(): Promise<string | null> {
  return memo("analytics-property", 10 * 60_000, async () => {
    const parsed = parsePropertyId((await settingsRef().get()).data()?.propertyId);
    return "id" in parsed ? parsed.id : null;
  });
}

export async function savePropertyId(input: unknown, actorUid: string): Promise<string> {
  const parsed = parsePropertyId(input);
  if ("error" in parsed) throw new HttpError(400, parsed.error);
  await settingsRef().set({ propertyId: parsed.id, updatedAt: new Date().toISOString(), updatedBy: actorUid });
  forgetMemo();
  return parsed.id;
}

class GoogleRefusal extends Error {
  constructor(public problem: VisitorProblem) { super(problem); }
}

async function ask(id: string, token: string, body: unknown): Promise<unknown> {
  const response = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${id}:runReport`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(10_000), cache: "no-store",
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    console.warn(`VEGORA visitor numbers: Google Analytics answered ${response.status}`, text.slice(0, 300));
    throw new GoogleRefusal(visitorProblem(response.status, text));
  }
  return response.json();
}

async function fetchReport(id: string, period: InsightsPeriod): Promise<VisitorReport> {
  const tokenResponse = await fetch(tokenUrl, { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(5_000), cache: "no-store" });
  const token = (await tokenResponse.json() as { access_token?: string }).access_token;
  if (!tokenResponse.ok || !token) throw new GoogleRefusal("unavailable");
  const requests = visitorRequests(period);
  const [totals, sources] = await Promise.all([ask(id, token, requests.totals), ask(id, token, requests.sources)]);
  return visitorReport(totals, sources);
}

export type VisitorAnswer =
  | { connected: true; propertyId: string; report: VisitorReport }
  | { connected: false; propertyId: string | null; problem: VisitorProblem };

/** Visitor numbers for a period. Google is asked at most once every ten minutes per period. */
export async function visitorNumbers(period: InsightsPeriod): Promise<VisitorAnswer> {
  const id = await propertyId();
  if (!id) return { connected: false, propertyId: null, problem: "not_connected" };
  try {
    const report = await memo(`visitors:${id}:${period}`, 10 * 60_000, () => fetchReport(id, period));
    return { connected: true, propertyId: id, report };
  } catch (error) {
    if (!(error instanceof GoogleRefusal)) console.warn("VEGORA visitor numbers could not be read", error);
    return { connected: false, propertyId: id, problem: error instanceof GoogleRefusal ? error.problem : "unavailable" };
  }
}
