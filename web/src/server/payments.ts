// Stripe service. Two modes:
//   - Real: Stripe checkout session + webhook (configured via env)
//   - Dev bypass: returns a fake "paid" payment when DEV_PAYWALL_BYPASS=true
//                 AND no Stripe keys present. Lets you demo without keys.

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

export async function createCheckout(input: {
  scanId: string;
  bundle?: boolean;
}): Promise<CheckoutResult> {
  const env = getEnv();

  // Dev bypass path — no Stripe needed.
  if (
    env.DEV_PAYWALL_BYPASS === "true" &&
    !isStripeConfigured()
  ) {
    // Persist a fake "created" payment that flips to "paid" on the bypass callback.
    await prisma.payment.upsert({
      where: { scanId: input.scanId },
      create: {
        scanId: input.scanId,
        amountCents: input.bundle ? BUNDLE_PRICE_USD : SINGLE_PRICE_USD,
        status: "created",
      },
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
    return {
      ok: false,
      error: "stripe_not_configured",
    };
  }

  // Real Stripe Checkout path.
  // Note: this import is dynamic so dev mode without `stripe` installed still
  // works (placeholder for Epic 7 — wrap fully when Stripe account exists).
  // const Stripe = (await import("stripe")).default;
  // const stripe = new Stripe(env.STRIPE_SECRET_KEY);
  // ...
  return {
    ok: false,
    error: "stripe_not_implemented_in_mvp_build",
  };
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
  await prisma.payment.upsert({
    where: { scanId },
    create: {
      scanId,
      amountCents: SINGLE_PRICE_USD,
      status: "paid",
      paidAt: new Date(),
    },
    update: {
      status: "paid",
      paidAt: new Date(),
    },
  });
  await prisma.scan.update({
    where: { id: scanId },
    data: { tier: "paid", status: "report_ready" },
  });
  await prisma.report.update({
    where: { scanId },
    data: { unlocked: true, unlockedAt: new Date() },
  });
  return true;
}
