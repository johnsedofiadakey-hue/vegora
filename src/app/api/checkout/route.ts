import { loadCheckoutConfig } from "@/lib/server/delivery-settings";
import { jsonError, readJson, HttpError } from "@/lib/server/http";
import { failInitialization, parseCheckoutInput, reserveOrder, markOrderInitialized } from "@/lib/server/orders";
import { initializePaystack } from "@/lib/server/paystack";
import { clientAddress, createRateLimiter, rateLimited } from "@/lib/server/rate-limit";
import { voucherMisses } from "@/lib/server/voucher-brake";

export const runtime = "nodejs";

// Every new checkout holds stock for 30 minutes, so starting them is limited.
const perContact = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });
const perCaller = createRateLimiter({ limit: 12, windowMs: 10 * 60_000 });
// Pay-on-delivery orders hold stock for up to two days without any online payment, so they get a tighter brake.
const perCallerCod = createRateLimiter({ limit: 5, windowMs: 60 * 60_000 });
// Trying vouchers at checkout counts against the same brake as the voucher check page.
const perCallerVoucher = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });

export async function POST(request: Request) {
  try {
    // Read the delivery areas fresh, so the order uses the price the admin last saved.
    const config = await loadCheckoutConfig(true);
    const caller = perCaller.check(clientAddress(request));
    if (!caller.ok) return rateLimited(caller.retryAfterSeconds);
    const input = parseCheckoutInput(await readJson(request));
    if (input.voucherCode) {
      const voucherTry = perCallerVoucher.check(clientAddress(request));
      if (!voucherTry.ok) return rateLimited(voucherTry.retryAfterSeconds);
      const wait = voucherMisses.blockedFor();
      if (wait) return rateLimited(wait);
    }
    if (input.paymentMethod === "cash_on_delivery") {
      const codTry = perCallerCod.check(clientAddress(request));
      if (!codTry.ok) return rateLimited(codTry.retryAfterSeconds);
    }
    const contact = perContact.check(input.email);
    if (!contact.ok) return rateLimited(contact.retryAfterSeconds);
    const { order, created } = await reserveOrder(input, config);
    // Pay on delivery: nothing to pay online. The order is placed and waits for the admin's confirmation call.
    if (order.paymentMethod === "cash_on_delivery") {
      return Response.json({ orderId: order.reference, reference: order.reference, cod: true },
        { status: created ? 201 : 200, headers: { "Cache-Control": "no-store" } });
    }
    if (!created) {
      if (order.status === "pending_payment" && order.authorizationUrl && new Date().toISOString() < order.reservationExpiresAt) {
        return Response.json({ orderId: order.reference, reference: order.reference, authorizationUrl: order.authorizationUrl },
          { headers: { "Cache-Control": "no-store" } });
      }
      throw new HttpError(409, "This checkout has already been started. Start a fresh checkout to try again");
    }
    let authorizationUrl: string;
    try {
      const result = await initializePaystack({ secretKey: config.secretKey,
        email: order.email, amountMinor: order.totalMinor, reference: order.reference,
        callbackUrl: `${config.siteUrl}/checkout/return` });
      authorizationUrl = result.authorizationUrl;
    } catch (error) {
      await failInitialization(order.reference);
      throw error;
    }
    const initialized = await markOrderInitialized(order.reference, authorizationUrl);
    if (initialized.status !== "pending_payment" || !initialized.authorizationUrl) {
      throw new HttpError(409, "Checkout state changed. Please contact VEGORA before trying again");
    }
    return Response.json({ orderId: initialized.reference, reference: initialized.reference,
      authorizationUrl: initialized.authorizationUrl }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
