# Interview Round 2 — Codex: What to Build Next

Context: The MVP scaffold from Round 1 (see `INTERVIEW-CODEX.md` + `INTERVIEW-SYNTHESIS.md`) has shipped end-to-end in dev: Next.js 15 + Cheerio crawler + 8-category scoring + dev-bypass checkout + free/paid split at $29 / $79. Smoke test against example.com returns 46/100. What's the next highest-leverage move, given that no real money has changed hands yet?

A1: Wire the **real Stripe Checkout webhook** so `checkout.session.completed` actually flips `Payment.status = "paid"` and `Report.unlocked = true`, then add a **"Download full report" button** (HTML now, PDF later) on `/scans/[id]`.
A1.why: Right now the `/api/stripe/webhook` route returns `{ received: true, validated: false, reason: "mvp_placeholder" }` — a paying customer who completes Stripe Checkout will see a successful Stripe screen, return to the site, and find the paid sections still locked. This is the single bug that converts revenue into churn; every other feature is moot until money unlocks the report.
A1.risk: Until the webhook is live we cannot truthfully run a $29 WTP test, so we may build downstream features against a flow that has not yet proven it converts at all.

A2: I push back on **"scans run in background inside request handler"** and **"mock-first AI default"**, and I defend the other two cuts.
  - **Scans in request handler** → NO. A single Cheerio fetch against a real homepage is 3–8s end-to-end (DNS + TLS + fetch + parse + score). Vercel hobby = 10s timeout, Pro = 60s. One slow site (`setTimeout`-heavy homepages, slow DNS, cold-start TLS) and we serve a 504 with a half-written `Scan` row and no report. Fix in <1 day: POST /api/scans writes the row and returns `{ id }` immediately; the score+report job runs in a `setImmediate`/Promise after the response, or in a tiny separate Node worker (`web/scripts/worker.ts`) looped by `pm2`/`fly machine`/`render cron`. UI polls `GET /api/scans/:id` until `status === "report_ready"`. This costs ~50 LOC and removes the production-time-bomb before our first ad click.
  - **Mock-first AI default** → push back on it as a *hard* default. Keep mock as the default for dev/tests, but the production path should accept `LLM_PROVIDER=openai|anthropic|mock` from env and **log a warning + metric** when a paid scan runs on mock. Real LLM is what differentiates the report from an SEO audit (A11 in synthesis). $0.02–$0.10 per paid scan is well inside a $29 margin.
  - **Tiered paywall = NO until 50 buyers** → agree. Ship flat $29/$79; ARPU-by-tier optimization is a Phase-3 problem.
  - **SQLite single-process** → agree for now. Vercel serverless will break it, but until we have a paying customer hitting Vercel cold-starts concurrently we are solving a non-problem. Move to Neon free tier at the first sign of real traffic (≥10 paid scans/week), not before.

A3: Do NOT build — until 50 paying users — any of:
  - **Playwright escalation** (Cheerio handles >90% of marketing sites; the JS-heavy edge case can wait).
  - **PDF export** (HTML print stylesheet + `window.print()` covers 80% of the "download" need; a real PDF adds a 30MB Chromium dep or Puppeteer).
  - **Real OpenAI/Anthropic as the unconditional default** (keep gated behind env flag + per-scan cost cap).
  - **Persistent re-scan / monitoring / cron** (we have no evidence anyone wants this yet).
  - **Agency portal, team accounts, white-label** (no ask from any buyer yet).
  - **Public benchmark dataset** (premature category-positioning until we have n>50 reports to benchmark against).
  - **llms.txt generator** (real but not load-bearing — surface it as a one-line "recommendation" in the report).
  - **Auth / accounts / login** (single-shot paid URL + emailed report is sufficient at this volume).
  - **Affiliate / partner program, API for partners, webhooks out**.
  - **Localization beyond English**.

A4: The first infrastructure debt that bites is **synchronous scan in the request handler**. It will produce 504s on real sites long before it produces a Stripe charge. Cheap fix: make `POST /api/scans` return immediately with a 202 + `scan_id`; run the scan+score+report pipeline in a background loop (`Promise.resolve().then(...)` or a single `node web/scripts/worker.js` polling `prisma.scan.findFirst({ where: { status: "created" }, orderBy: { createdAt: "asc" } })` every 1s, with a row-level `SELECT ... FOR UPDATE`-style claim via `updateMany` on a `lockedAt` column). Add `status` polling from `/scans/[id]` every 2s. Total cost: ~1 day, ~150 LOC, no new infra. Second-order debt to fix in the same PR: add a per-scan timeout (15s for fetch, 30s total) so a hung target can't park a worker.

A5: The website is live with dev-bypass; we already know scan → "pay" CTR is unmeasurable. The cheapest WTP test is a **two-arm price split on the existing `/checkout` page** running for 7 days:
  - **Arm A (control, current)**: $29 single / $79 bundle.
  - **Arm B (lower)**: $19 single / $59 bundle.
  - Bucket by `Math.random()` or by hash of `scan_id % 2`; record which arm each `Payment` row was created under. Drive ~200 paid-eligible visitors via $150 of LinkedIn/X ads targeting "SaaS marketing lead" (synthesis A2). Measure **revenue per visitor**, not conversion rate — at $29 vs $19, the lower price must lift conversion by ≥53% to beat the control.
  - Variant C (optional): a third arm showing **$49 single only**, no bundle, to test whether the bundle actually helps or just confuses the impulse decision.
  - Pass criterion: revenue/visitor ≥ control AND ≥3 paid conversions in the winner arm. Fail criterion: <2 paid conversions across all arms → WTP not yet validated, stop spending on ads and fix the funnel (probably the teaser → paid reveal transition) before retesting.