import assert from "node:assert/strict";
import test from "node:test";
import { parsePropertyId, sourceName, visitorDateRange, visitorProblem, visitorReport, visitorRequests } from "../src/lib/visitors.ts";

const now = new Date("2026-12-03T10:00:00Z");

test("only a numeric Property ID is accepted, and the Measurement ID gets its own explanation", () => {
  assert.deepEqual(parsePropertyId(" 123456789 "), { id: "123456789" });
  assert.deepEqual(parsePropertyId("properties/123456789"), { id: "123456789" });
  assert.match(parsePropertyId("G-R3LSFHQ89Y").error, /Measurement ID/);
  for (const bad of ["", "12345", "abc123456", "123456789/../x", "1".repeat(16), 123456789, undefined]) assert.ok(parsePropertyId(bad).error, String(bad));
});

test("periods match the sales figures", () => {
  assert.deepEqual(visitorDateRange("today", now), { startDate: "2026-12-03", endDate: "2026-12-03" });
  assert.deepEqual(visitorDateRange("7d", now), { startDate: "2026-11-27", endDate: "2026-12-03" });
  assert.deepEqual(visitorDateRange("30d", now), { startDate: "2026-11-04", endDate: "2026-12-03" });
  assert.deepEqual(visitorDateRange("month", now), { startDate: "2026-12-01", endDate: "2026-12-03" });
  assert.equal(visitorRequests("7d", now).sources.limit, 8);
});

test("Google's answer becomes plain numbers, with one line per source", () => {
  const totals = { rows: [{ metricValues: [{ value: "120" }, { value: "150" }, { value: "431" }] }] };
  const row = (source, visits) => ({ dimensionValues: [{ value: source }], metricValues: [{ value: visits }] });
  const report = visitorReport(totals, { rows: [row("(direct) / (none)", "40"), row("l.facebook.com / referral", "30"), row("facebook.com / referral", "25"), row("ig / paid", "50"), row("google / organic", "5")] });
  assert.deepEqual([report.visitors, report.visits, report.pageViews], [120, 150, 431]);
  assert.deepEqual(report.sources, [{ label: "Facebook", visits: 55 }, { label: "Instagram ad", visits: 50 }, { label: "Typed the address or unknown", visits: 40 }, { label: "Google search", visits: 5 }]);
  assert.deepEqual(visitorReport({}, null), { visitors: 0, visits: 0, pageViews: 0, sources: [] });
  assert.equal(sourceName("(not set) / (not set)"), "Unknown");
});

test("a refusal is explained", () => {
  assert.equal(visitorProblem(403, "PERMISSION_DENIED"), "no_access");
  assert.equal(visitorProblem(403, "Google Analytics Data API has not been used in project 1 before or it is disabled"), "api_off");
  assert.equal(visitorProblem(500, ""), "unavailable");
});
