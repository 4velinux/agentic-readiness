// Stripe service. Two modes:
//   - Real: Stripe Checkout session + signature-verified webhook (when
//     STRIPE_SECRET_KEY is set). The webhook calls markScanPaid on
//     checkout.session.completed.
//   - Dev bypass: returns a fake "paid" unlock when DEV_PAYWALL_BYPASS=true AND
//     Stripe is not configured AND not in production. Lets you demo without keys.

import type Stripe from "stripe";
import { prisma } from "../lib/db";
import { isStripeConfigured, getEnv } from "../lib/env";

export const SINGLE_PRICE_USD = 29_00;
export const BUNDLE_PRICE_USD = 79_00;

export interface CheckoutResult {
  ok: boolean;
  url?: string;
  sessionId?: string;
  bypass?: boolean;
  error?: string;
}

let stripeClient: Stripe | null = null;
async function getStripe(): Promise<Stripe> {
  if (stripeClient) return stripeClient;
  const env = getEnv();
  const Stripe = (await import("stripe")).default;
  stripeClient = new Stripe(env.STRIPE_SECRET_KEY!);
  return stripeClient;
}

// Single source of truth for granting paid access. Idempotent.
export async function markScanPaid(
  scanId: string,
  amountCents: number,
  stripeSessionId?: string,
): Promise<void> {
  await prisma.payment.upsert({
    where: { scanId },
    create: {
      scanId,
      amountCents,
      status: "paid",
      paidAt: new Date(),
      ...(stripeSessionId ? { stripeSessionId } : {}),
    },
    update: {
      status: "paid",
      paidAt: new Date(),
      ...(stripeSessionId ? { stripeSessionId } : {}),
    },
  });
  await prisma.scan.update({
    where: { id: scanId },
    data: { tier: "paid" },
  });
  await prisma.report.updateMany({
    where: { scanId },
    data: { unlocked: true, unlockedAt: new Date() },
  });
}

export async function createCheckout(input: {
  scanId: string;
  bundle?: boolean;
}): Promise<CheckoutResult> {
  const env = getEnv();
  const amount = input.bundle ? BUNDLE_PRICE_USD : SINGLE_PRICE_USD;

  // Dev bypass path — no Stripe needed. Guarded off in production.
  if (
    env.DEV_PAYWALL_BYPASS === "true" &&
    env.NODE_ENV !== "production" &&
    !isStripeConfigured()
  ) {
    await prisma.payment.upsert({
      where: { scanId: input.scanId },
      create: { scanId: input.scanId, amountCents: amount, status: "created" },
      update: {},
    });
    return {
      ok: true,
      url: `/api/checkout?scan_id=${input.scanId}&bypass=1`,
      sessionId: `dev_bypass_${input.scanId}`,
      bypass: true,
    };
  }

  if (!isStripeConfigured()) {
    return { ok: false, error: "stripe_not_configured" };
  }

  // Real Stripe Checkout. Inline price_data so no pre-made Price ID is needed.
  try {
    const stripe = await getStripe();
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: "usd",
            unit_amount: amount,
            product_data: {
              name: input.bundle
                ? "Agentic Readiness — 5-site bundle"
                : "Agentic Readiness — single-site audit",
            },
          },
          quantity: 1,
        },
      ],
      metadata: { scanId: input.scanId, bundle: input.bundle ? "1" : "0" },
      success_url: `${env.APP_URL}/scans/${input.scanId}?unlocked=1`,
      cancel_url: `${env.APP_URL}/scans/${input.scanId}`,
    });
    await prisma.payment.upsert({
      where: { scanId: input.scanId },
      create: {
        scanId: input.scanId,
        amountCents: amount,
        status: "created",
        stripeSessionId: session.id,
      },
      update: { stripeSessionId: session.id },
    });
    if (!session.url) return { ok: false, error: "stripe_no_url" };
    return { ok: true, url: session.url, sessionId: session.id };
  } catch (err) {
    console.error("[stripe] checkout failed:", (err as Error).message);
    return { ok: false, error: "stripe_checkout_failed" };
  }
}

export async function applyBypassUnlock(scanId: string): Promise<boolean> {
  const env = getEnv();
  // Never honor the bypass in production, and never when Stripe is configured
  // (a real payment path exists — the bypass would be a free-unlock hole).
  if (
    env.DEV_PAYWALL_BYPASS !== "true" ||
    env.NODE_ENV === "production" ||
    isStripeConfigured()
  ) {
    return false;
  }
  await markScanPaid(scanId, SINGLE_PRICE_USD);
  await prisma.scan.update({
    where: { id: scanId },
    data: { status: "report_ready" },
  });
  return true;
}
