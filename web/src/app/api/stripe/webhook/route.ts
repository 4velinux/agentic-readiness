import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { markScanPaid, SINGLE_PRICE_USD, BUNDLE_PRICE_USD } from "@/server/payments";

// Stripe webhook handler. Verifies the signature with the raw request body and
// only unlocks a report on a genuine checkout.session.completed event. Without
// a configured secret it returns 503; a forged/invalid signature returns 400.
// It never returns 200 to an unverified request.

export async function POST(req: Request) {
  const env = getEnv();
  if (!env.STRIPE_WEBHOOK_SECRET || !env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 });
  }

  const sig = req.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json({ error: "missing_signature" }, { status: 400 });
  }

  const rawBody = await req.text();
  const Stripe = (await import("stripe")).default;
  const stripe = new Stripe(env.STRIPE_SECRET_KEY);

  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("[stripe] signature verification failed:", (err as Error).message);
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as {
        metadata?: { scanId?: string; bundle?: string };
        id?: string;
      };
      const scanId = session.metadata?.scanId;
      if (scanId) {
        const amount =
          session.metadata?.bundle === "1" ? BUNDLE_PRICE_USD : SINGLE_PRICE_USD;
        await markScanPaid(scanId, amount, session.id);
      }
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[stripe] webhook handler error:", (err as Error).message);
    return NextResponse.json({ error: "handler_error" }, { status: 500 });
  }
}
