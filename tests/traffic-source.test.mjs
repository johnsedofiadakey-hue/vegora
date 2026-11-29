import assert from "node:assert/strict";
import test from "node:test";
import {
  nextSavedSource, parseTrafficSource, readSavedRecord, readTouch, sourceChannel, sourceKeepDays, sourceLabel,
} from "../src/lib/traffic-source.ts";

const phone = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36";
const visit = (path, referrer = "", userAgent = phone) => readTouch({ url: `https://www.shopvegora.com${path}`, referrer, userAgent });
const channel = (path, referrer, userAgent) => sourceChannel(visit(path, referrer, userAgent));

test("a labelled link says exactly where it came from", () => {
  const touch = visit("/?utm_source=instagram&utm_medium=ad&utm_campaign=december", "https://l.instagram.com/");
  assert.equal(sourceLabel(touch), "Instagram ad · december");
  // What Meta's own URL parameters send: ig, fb, msg, an.
  assert.equal(channel("/men?utm_source=ig&utm_medium=paid"), "Instagram ad");
  assert.equal(channel("/?utm_source=fb&utm_medium=paid_social"), "Facebook ad");
  assert.equal(channel("/?utm_source=whatsapp&utm_medium=status"), "WhatsApp");
  assert.equal(channel("/?utm_source=Radio&utm_medium=spot"), "Radio");
});

test("ad click markers are recognised, but Facebook's own marker alone is not called an advert", () => {
  assert.equal(channel("/?gclid=abc"), "Google ad");
  assert.equal(channel("/?ttclid=abc"), "TikTok ad");
  assert.equal(channel("/?fbclid=abc"), "Facebook");
  assert.equal(channel("/?fbclid=abc", "", `${phone} Instagram 300.0`), "Instagram");
});

test("the referring site is recognised", () => {
  assert.equal(channel("/", "https://l.facebook.com/l.php"), "Facebook");
  assert.equal(channel("/", "https://www.google.com.gh/"), "Google search");
  assert.equal(channel("/", "https://www.google.com/search?q=vegora"), "Google search");
  assert.equal(channel("/", "https://t.co/abc"), "X (Twitter)");
  assert.equal(channel("/", "https://web.whatsapp.com/"), "WhatsApp");
  assert.equal(channel("/", "https://www.ghanaweb.com/news"), "Ghanaweb.com");
  // A look-alike name is not mistaken for the real one.
  assert.equal(channel("/", "https://notinstagram.com/"), "Notinstagram.com");
});

test("direct visits, moving around the shop and returning from Paystack change nothing", () => {
  assert.equal(visit("/"), null);
  assert.equal(visit("/men", "https://www.shopvegora.com/"), null);
  assert.equal(visit("/men", "https://shopvegora.com/"), null);
  assert.equal(visit("/checkout/return?reference=VG-x", "https://checkout.paystack.com/"), null);
  assert.equal(visit("/checkout/return?reference=VG-x", "https://standard.paystack.co/"), null);
  assert.equal(readTouch({ url: "not a url", referrer: "", userAgent: phone }), null);
});

test("an app's own browser is a weak clue that never replaces a clearer one", () => {
  const now = Date.UTC(2026, 11, 1);
  const clear = nextSavedSource(null, visit("/?utm_source=ig&utm_medium=paid&utm_campaign=xmas"), now);
  const weak = visit("/", "", `${phone} FBAN/FBIOS`);
  assert.equal(weak.weak, true);
  assert.deepEqual(nextSavedSource(clear, weak, now + 1000), clear);
  assert.equal(sourceChannel(nextSavedSource(null, weak, now).touch), "Facebook");
  // A new clear visit replaces the old one; a direct visit keeps it; after 30 days it is forgotten.
  assert.equal(sourceChannel(nextSavedSource(clear, visit("/?gclid=1"), now + 2000).touch), "Google ad");
  assert.deepEqual(nextSavedSource(clear, null, now + 86_400_000), clear);
  assert.equal(nextSavedSource(clear, null, now + (sourceKeepDays + 1) * 86_400_000), null);
  assert.equal(nextSavedSource(clear, weak, now + (sourceKeepDays + 1) * 86_400_000).touch.source, "facebook");
  assert.equal("weak" in clear.touch, false);
});

test("what a browser sends is cut to size and cleaned, and rubbish is dropped", () => {
  assert.equal(parseTrafficSource(null), null);
  assert.equal(parseTrafficSource("instagram"), null);
  assert.equal(parseTrafficSource({ medium: "ad" }), null);
  const long = parseTrafficSource({ source: "<script>X".repeat(30), medium: 5, campaign: "a\nb".repeat(60), referrer: "x".repeat(300), extra: 1 });
  assert.ok(long.source.length <= 60 && !/[<>]/.test(long.source));
  assert.equal(long.medium, "");
  assert.ok(long.campaign.length <= 80 && !long.campaign.includes("\n"));
  assert.equal(long.referrer.length, 100);
  assert.equal(long.extra, undefined);
  assert.equal(readSavedRecord("{bad"), null);
  assert.equal(readSavedRecord(JSON.stringify({ touch: { source: "ig" } })), null);
  assert.equal(readSavedRecord(JSON.stringify({ touch: { source: "ig" }, at: 5 })).touch.source, "ig");
});

test("old orders say not recorded; new ones without a source say direct", () => {
  assert.equal(sourceLabel(undefined), "Not recorded");
  assert.equal(sourceLabel(null), "Direct or unknown");
});
