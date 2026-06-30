# Round 2 Synthesis — What to Build Next

Date: 2026-06-30
Inputs:
- docs/INTERVIEW-ANTIGRAVITY-ROUND2.md
- docs/INTERVIEW-CLAUDE-ROUND2.md
- docs/INTERVIEW-CODEX-ROUND2.md (note: Codex's A11 and A12 differed from the others; we aligned on Antigravity + Claude's posture)
- docs/SECURITY-AUDIT.md (4 critical findings)
- docs/COMPETITIVE-LANDSCAPE.md (12 direct + 7 adjacent competitors)

## Three consultants converge on the same priority order

All three independently picked the same top-3 build order, with a single disagreement we'll resolve below.

**Agreed top-1 (everyone):** Real Stripe + working webhook. Demo is not a business until a card can be charged and the report unlocks. ~150–250 lines + ~3 hours.

**Agreed top-2 (split, see resolution):** Background-queue scans before first paid traffic + SQLite → Neon Postgres swap before first real Stripe test.

**Agreed top-3 (everyone):** Sentry today, before any of the above, because without it 504 looks identical to 200 in logs.

**Single disagreement:**

| Question | Antigravity | Claude | Orchestrator decision |
|----------|-------------|--------|-----------------------|
| When to flip on real LLM | $79 bundle from day 1, $29 stays mock | All paid reports from day 1, ~$0.0008/scan with gpt-4o-mini | **Claude's view.** Cost is negligible (~$0.10/mo at 100 scans), perception upgrade is the wow moment that justifies $29 over a free Lighthouse run. Keep mock as the *fallback* when OPENAI_API_KEY is unset. |

## Priority queue (next 30 days)

Ordered by ROI, with effort estimates.

### Day 1 — Quick security wins (today, ~3 hours)

These ship before any user-facing work because they are CRITICAL findings from the security audit:

1. **SSRF: IP allowlist + DNS pre-resolution.** `web/src/lib/normalize.ts` must reject IP literals and DNS-resolved private/loopback/link-local/CGNAT/multicast ranges. Effort: S. 1 afternoon.
   - Verify: `curl -X POST /api/scans -d '{"url":"http://127.0.0.1/"}'` returns 400.

2. **SSRF via redirects: manual redirect handling.** `web/src/lib/crawl/http.ts` → `redirect: "manual"` + walk redirects with re-validation on every hop. Effort: S.
   - Verify: 302 to 169.254.169.254 from a public URL ends with status=failed, errorMsg=blocked_host.

3. **Stripe webhook: refuse to be silent.** `web/src/app/api/stripe/webhook/route.ts` must return 503 if STRIPE_WEBHOOK_SECRET is missing (never 200 on unverified traffic). Effort: XS.

4. **Dev paywall bypass: hard production guard.** Startup check in `web/src/lib/env.ts` throws if `NODE_ENV=production && DEV_PAYWALL_BYPASS=true`. Effort: XS.

5. **HTML body size cap.** Cap fetched HTML at 2 MB inside `web/src/lib/crawl/http.ts`. Effort: XS. Cheerio DoS guard.

6. **Per-IP rate limit on `/api/scans`.** Best free option: Vercel's Edge Middleware token bucket, or a tiny in-memory LRU keyed by IP. Effort: S.

### Day 2 — Wire real Stripe (the only thing that creates revenue)

7. **Real Stripe Checkout with single price.** `web/src/server/payments.ts` calls `stripe.checkout.sessions.create` with `metadata: { scanId }` + `mode: "payment"` + the configured Price ID. Effort: M.

8. **Stripe webhook that actually unlocks the report.** `web/src/app/api/stripe/webhook/route.ts`:
   - Read raw body via `req.text()`
   - `stripe.webhooks.constructEvent(rawBody, sig, WEBHOOK_SECRET)` → 400 on failure
   - Handle `checkout.session.completed` → upsert Payment.paid + Scan.tier=paid + Report.unlocked=true
   - Idempotency: store `stripe_event_id` and dedupe before mutating
   Effort: M.

9. **Production guard: kill dev-bypass unless `NODE_ENV=development`.** Already in #4; here we make it also block the `POST /api/checkout` route from returning the bypass URL in prod. Effort: XS.

### Day 3 — Background queue for scans (before paid traffic)

10. **QStash or Inngest queue integration.** `POST /api/scans` writes the row, returns 202 immediately; a worker process pulls and runs `runScan()`. Both are $0 up to ~1k jobs/day. Effort: M (4–6 hours).
    - If queue is too much: cheap fallback is a 25s `Promise.race` ceiling inside the request, persist partial state, return "Scan in progress — refresh in 30s". Buys ~3 weeks.

### Day 4 — Database swap (before first real Stripe test)

11. **SQLite → Postgres (Neon free tier).** One datasource swap + `prisma migrate dev`. Effort: S (~2 hours including dev data migration).

12. **PII retention: 7-day delete job.** Stored HTML/cleanText/facts expire after report delivery. Effort: S. GDPR/CCPA hygiene + frees DB.

13. **Sentry instrumentation today.** 10 minutes. Critical for diagnosing what we cannot see in logs.

### Day 5 — LLM flip on

14. **gpt-4o-mini becomes default for paid reports.** Keep mock as fallback when OPENAI_API_KEY is unset. Cost: ~$0.0008/scan, negligible. Effort: XS.

### Days 6–30 — Distribution, not more features

15. **LinkedIn DMs → first $29 customer.** Per Antigravity A5 recipe: 10 hand-scanned sample reports as trust assets + 50 targeted DMs to B2B SaaS marketing leads. $0 cost. ~6 hours human time.

16. **Methodology page (SEO + trust).** "How we score AI readiness" — Profound / Otterly / Peec all rank thin content on this query. Effort: S (a 1-page static site page).

17. **Product Hunt + Show HN launch** *after* we have at least 3 paying customers and at least 5 published sample reports. Effort: S for launch, M for the assets.

## Competitive moat (30-day defense)

Per COMPETITIVE-LANDSCAPE findings, the three differentiation moves we should commit to in copy + landing + Product Hunt tagline:

1. **"No subscription. $29 single, $79 5-pack."** Every subscription competitor is $99–$699/mo. Make this the literal homepage headline.
2. **8 explainable categories.** Cite the failing line for each signal. Show the snippet. Show the fix.
3. **One highest-leverage recommendation.** Headline CTA = "Add Organization JSON-LD." Not a 30-item checklist.

## What we deliberately do NOT build before 50 buyers

Hard no-go list (explicit answers to A3 + competitive white space):

- Tiered paywall / basic-pro-enterprise
- Agency portal / team seats / multi-tenant
- Persistent monitoring / scheduled re-scans
- PDF export (browser print-to-PDF is 90% of the value at 1% of the cost)
- Playwright escalation (Cheerio handles ≥90% of B2B SaaS; only wire after 5+ "scan missed our React app" refund tickets)
- Real OpenAI + Anthropic provider parity (gpt-4o-mini covers 100% of v1)
- Public benchmark dataset (built from the corpus of *paid* scans we accumulate)
- Originality & Voice scoring depth (already over-weighted in v1)
- SSO / NextAuth / magic-link auth (signed scan_id token in URL is fine for v1)
- Coupons / promo codes / referral programs
- CORS opens (the site is server-rendered; default Next.js is restrictive)

## Open decisions for the user (orchestrator needs input)

- **Stripe Price ID.** I don't have one. Need either a real Stripe test-mode price id or for you to provision a Stripe account. Alternative: ship dev-bypass only for now and not take real money until we have 5 paying engagements.
- **Hosting.** The recommended path was Vercel, but the SQLite + scan-in-handler combination argues against Vercel for the first 30 days. Real options: (a) single-VPS deploy (Railway / Fly / Hetzner $4/mo), (b) Vercel for static + Railway for the API + Postgres, (c) all on Vercel with QStash queue + Neon Postgres.
- **OpenAI API key.** gpt-4o-mini is the day-1 default per Claude's A2.iii. If you don't have a key provisioned, I can either skip Step 14 entirely or wire it behind the `LLM_PROVIDER=openai` flag ready to flip on.
- **Sentry.** Free tier, 5k events/mo. Wire it now, costs nothing.

## Risks still on the board (after the 30-day push)

- **Profound adds a one-shot tier.** With $1B valuation, they can. Mitigation: brand on "no subscription, no upsell" hard.
- **Semrush / Ahrefs add "AI Site Audit" as a free addon.** Mitigation: explainability + 8-category depth on every signal.
- **AgentReady monetizes.** They're free + 3-layer scoring, one pricing-page change away. Mitigation: ship first; secure "Agentic Readiness" keyword + Product Hunt.
- **OSS clones commoditize the audit engine.** Mitigation: the report *format* and recommendation ranking are moats, not the engine.
- **"AI citation guarantee" becomes regulatory.** Mitigation: our anti-promise positioning is exactly the long-term brand.

## One-line decision the orchestrator is making for you

**Order: ship security wins today → wire real Stripe on day 2 → background queue + Postgres swap on days 3–4 → flip on gpt-4o-mini on day 5 → run LinkedIn DMs day 6+ → Product Hunt only after 3 paid customers.**

That's the highest-ROI 30-day push. The internals of every step are simpler than this plan looks — total engineering effort ~16–24 hours, the rest is waiting for revenue signal.
