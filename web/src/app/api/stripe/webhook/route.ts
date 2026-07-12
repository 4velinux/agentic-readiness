import { NextResponse } from "next/server";

// Stripe webhook handler.
// This build does not yet process live events (see server/payments.ts for the
// checkout wiring). Critically, it NEVER accepts an unverified request: without
// a configured secret it returns 503, and it never returns 200 to a forged
// call. The real constructEvent handler lands with the live Stripe checkout.

export async function POST() {
  if (!process.env.STRIPE_WEBHOOK_SECRET || !process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 });
  }
  return NextResponse.json({ error: "not_implemented" }, { status: 501 });
}
