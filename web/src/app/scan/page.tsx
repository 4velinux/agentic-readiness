"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ScanForm() {
  const [url, setUrl] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/scans", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          email: email.trim() || undefined,
          tier: "free",
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.error ?? `HTTP ${res.status}`);
      }
      const j = await res.json();
      router.push(`/scans/${j.scan_id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-20">
      <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-center">
        Audit a website for AI &amp; agent readiness
      </h1>
      <p className="muted text-center mt-4">
        We&apos;ll fetch the homepage, robots.txt, and sitemap.xml, extract what
        matters, and score it on 8 categories. Free teaser in about a minute.
      </p>

      <form onSubmit={handleSubmit} className="card mt-10 space-y-5">
        <div>
          <label className="label">Website URL</label>
          <input
            type="url"
            required
            autoFocus
            className="input"
            placeholder="https://example.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={busy}
          />
        </div>
        <div>
          <label className="label">Email (optional)</label>
          <input
            type="email"
            className="input"
            placeholder="you@company.com — only if you want a copy later"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={busy}
          />
        </div>
        {error && (
          <div className="text-bad text-sm bg-[#1a0e10] border border-bad rounded p-3">
            Couldn&apos;t start the scan: {error}
          </div>
        )}
        <button
          type="submit"
          className="btn btn-primary w-full justify-center text-base py-3"
          disabled={busy}
        >
          {busy ? "Starting scan…" : "Start free audit →"}
        </button>
        <p className="text-xs muted text-center">
          We don&apos;t store the scraped content for any longer than needed to
          generate your report. See the FAQ for the retention policy.
        </p>
      </form>
    </div>
  );
}
