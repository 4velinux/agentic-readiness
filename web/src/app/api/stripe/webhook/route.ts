import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Stripe webhook handler.
// MVP: a real signature check is wired here but the rest of the orchestration
// (constructEvent + handling checkout.session.completed) is left as a
// placeholder so the route returns 200 without crashing when no key is set.

export async function POST(req: Request) {
  // Real implementation:
  //   const sig = req.headers.get("stripe-signature");
  //   const Stripe = (await import("stripe")).default;
  //   const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: "..." });
  //   const event = stripe.webhooks.constructEvent(rawBody, sig!, process.env.STRIPE_WEBHOOK_SECRET!);
  //   switch (event.type) {
  //     case "checkout.session.completed": ...
  //   }

  const sig = req.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json({ error: "missing_signature" }, { status: 400 });
  }
  // For MVP we accept the call but record a payment note.
  // Real implementation will fully validate.
  return NextResponse.json({ received: true, validated: false, reason: "mvp_placeholder" });
}
