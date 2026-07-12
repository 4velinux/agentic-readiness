"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";

interface CheckoutLandingProps {
  searchParams: Promise<{ scan_id?: string; bundle?: string }>;
}

export default function CheckoutLanding({ searchParams }: CheckoutLandingProps) {
  const { scan_id: scanId, bundle } = use(searchParams);
  const isBundle = bundle === "1";

  const [siteUrl, setSiteUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!scanId) return;
    fetch(`/api/scans/${scanId}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load scan details");
        return res.json();
      })
      .then((data) => {
        setSiteUrl(data.url);
      })
      .catch((err) => {
        console.error(err);
      });
  }, [scanId]);

  if (!scanId) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-bad">
          Missing Scan ID
        </h1>
        <p className="muted mt-4">
          We couldn&apos;t find a valid scan ID for this checkout request.
        </p>
        <Link href="/" className="btn btn-primary mt-6 inline-flex">
          Go Home
        </Link>
      </div>
    );
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scan_id: scanId,
          bundle: isBundle,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to initiate payment");
      }

      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error("No redirect URL returned from payment provider");
      }
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto px-6 py-20 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">
        Confirm your audit
      </h1>
      
      {siteUrl && (
        <div className="mt-3 text-accent font-medium">
          Auditing: {siteUrl}
        </div>
      )}

      <p className="muted mt-4 leading-relaxed">
        {isBundle ? (
          <>
            Five-site bundle: <strong>$79</strong>. Perfect for agencies, portfolios, and multiple properties.
          </>
        ) : (
          <>
            Single-site audit: <strong>$29</strong>. Unlock the report for this website.
          </>
        )}
      </p>
      
      <p className="muted mt-2 text-sm">
        Payment unlocks all 8 category breakdowns, every finding, structured facts, LLM understanding, recommendation readiness, and your prioritized fix-it roadmap.
      </p>

      <form onSubmit={handleConfirm} className="card mt-10 text-left space-y-4">
        <p className="muted text-sm">
          In production, this initiates Stripe Checkout. In development mode with Stripe unconfigured, it redirects to a one-click bypass checkout.
        </p>

        {error && (
          <div className="text-bad text-sm bg-[#1a0e10] border border-bad rounded p-3">
            Checkout failed: {error}
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={busy}
            className="btn btn-primary flex-1 justify-center text-sm"
          >
            {busy ? "Processing..." : isBundle ? "Pay $79 & Unlock Bundle" : "Pay $29 & Unlock Report"}
          </button>
          <Link href={`/scans/${scanId}`} className="btn btn-ghost text-sm">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
