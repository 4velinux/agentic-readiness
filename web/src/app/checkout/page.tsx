import Link from "next/link";
import { redirect } from "next/navigation";

export default function CheckoutLanding({
  searchParams,
}: {
  searchParams: Promise<{ scan_id?: string; bundle?: string }>;
}) {
  // The actual checkout action goes through /api/checkout. For the MVP this
  // page is just a friendly confirmation that the price is what we said and
  // a link back to the scan if you changed your mind. The pricing display
  // matches the dev-bypass flow exactly so what you see is what you get.
  return (
    <div className="max-w-xl mx-auto px-6 py-20 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">
        Confirm your audit
      </h1>
      <p className="muted mt-4 leading-relaxed">
        Single-site audit: <strong>$29</strong> · Five-site bundle:{" "}
        <strong>$79</strong>. Payment unlocks all 8 category breakdowns, every
        finding, structured facts, LLM understanding, recommendation
        readiness, and your prioritized fix-it roadmap.
      </p>

      {/*
        The MVP ships with a developer-friendly bypass flow. Stripe Checkout is
        left as a clean reimplementation target — see server/payments.ts.
        The dev-bypass POSTs to /api/checkout, gets back a `?bypass=1` URL,
        then GETs it to apply the unlock.
      */}
      <form
        action="/api/checkout"
        method="POST"
        className="card mt-10 text-left space-y-4"
      >
        <input type="hidden" name="scan_id" id="scan_id" />
        <p className="muted text-sm">
          In production, this form posts to Stripe Checkout via /api/checkout.
          In dev mode without Stripe configured, it returns a one-click unlock.
        </p>
        <Link href="/" className="btn btn-ghost text-sm">
          Cancel
        </Link>
      </form>
    </div>
  );
}
