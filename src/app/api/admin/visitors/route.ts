import { insightsPeriods, type InsightsPeriod } from "@/lib/sales-insights";
import { requireAdmin } from "@/lib/server/admin-auth";
import { jsonError, readJson } from "@/lib/server/http";
import { createRateLimiter, rateLimited } from "@/lib/server/rate-limit";
import { analyticsReaderEmail, savePropertyId, visitorNumbers } from "@/lib/server/visitors";

export const runtime = "nodejs";

const perAdmin = createRateLimiter({ limit: 60, windowMs: 60_000 });

export async function GET(request: Request) {
  try {
    const uid = await requireAdmin(request);
    const limit = perAdmin.check(uid);
    if (!limit.ok) return rateLimited(limit.retryAfterSeconds);
    const asked = new URL(request.url).searchParams.get("period");
    const period: InsightsPeriod = insightsPeriods.find((item) => item.id === asked)?.id ?? "7d";
    return Response.json({ ...await visitorNumbers(period), readerEmail: analyticsReaderEmail() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}

// Saves the Google Analytics Property ID the numbers are read from.
export async function PUT(request: Request) {
  try {
    const uid = await requireAdmin(request);
    const body = await readJson(request);
    const value = body && typeof body === "object" ? (body as { propertyId?: unknown }).propertyId : undefined;
    return Response.json({ propertyId: await savePropertyId(value, uid) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
