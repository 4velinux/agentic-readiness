# Interview Round 2 — What to Build Next

Context: Round 1 set the scope (B2B founder ICP, $29 single / $79 bundle, Cheerio default, JSON-LD as the hero recommendation, mock-first LLM, no-code pre-launch validation). This round assumes the scan → teaser → pay → report loop is shipped end-to-end on Vercel with dev-bypass payments. The questions below are about the *next* bet, not the first one.

---

**A1: Wire the real Stripe webhook and unlock logic — end-to-end, with idempotency, on day one of "real money week."**

A1.why: Right now the dev-bypass `POST /api/checkout` flips a row in memory, and `POST /api/stripe/webhook` returns 200 without unlocking anything — that means the moment the first non-dev-buyer hits `/checkout`, we either silently lose the sale or we charge them and never deliver the report. This is the single biggest revenue leak in the codebase and it blocks the only experiment that produces real signal (A5). It is also small: ~150–250 lines (Stripe SDK call, signature verification, idempotency-key column, `paid=true` write, redirect on `/scans/[id]`), testable against Stripe CLI in an evening, and has zero design risk. Every other "next feature" is worthless until a paid checkout actually unlocks the report.
A1.risk: If we wire Stripe before we have any paying traffic, we may over-engineer (subscriptions, refunds, tax) for problems that don't exist yet — keep it dead simple: one-shot Checkout session, one webhook event (`checkout.session.completed`), no customer portal.

---

**A2: I push back on three of the four cutline decisions, in order of severity.**

1. **Background scans inside the request handler — flip this immediately.** Even a 2-pack of concurrent crawls at ~8–12s each blows past Vercel's 10s default function timeout on Hobby and 60s on Pro; once we hit 3 simultaneous scans we start returning 504s and losing the buyers we just paid ad money to acquire. Move scans to a queue (Inngest free tier or QStash — both are $0 up to ~1k jobs/day) and have `POST /api/scans` write a `queued` row and return `202` in <200ms. This is a 4–6 hour change and it unblocks every traffic spike.

2. **Mock-first AI default — partially agree, partially disagree.** Keep the mock as the default for the next ~25 buyers (it costs nothing and the deterministic score *is* the product), but flip the flag to `openai` for the **bundle ($79) tier from day one**. Five sites × LLM commentary is exactly where the report earns its price, and the margin ($79 − ~$1.50 LLM cost − ~$0.50 crawl = ~$77 gross) absorbs the API spend. The $29 single stays mock-only until 50 buyers.

3. **Tiered paywall = NO until 50 buyers — agree, don't change.** Flat $29 / $79 is the right call while conversion is unmeasured; tiers add decision friction at exactly the moment we need clean data.

4. **Single-database SQLite — agree for now, with a hard tripwire.** Keep SQLite *behind a `DATABASE_URL` switch* so the Vercel deployment can flip to Neon free tier (512MB) or Turso free tier when the *first* of these happens: (a) >2 simultaneous scans, (b) any 5xx from a function timeout, or (c) the 50th paying user. Don't migrate pre-emptively.

A2.risk: Moving scans to a queue introduces a new failure mode (jobs stuck in `queued`) that the dev-bypass happy path never exercises — we need a 60-second staleness watchdog before the first paid traffic hits.

---

**A3: Do NOT build any of the following until we have 50 paying users: (1) PDF export, (2) agency portal / multi-tenant accounts, (3) persistent monitoring / scheduled re-scans, (4) Playwright escalation, (5) real OpenAI/Anthropic provider on the single-report tier, (6) public benchmark dataset, (7) SSO, (8) coupon / promo codes, (9) in-app dashboards beyond the single `/scans/[id]` page.**

Reasoning: each of these is 1–4 weeks of work that does not move the only metric that matters right now — *paid conversion rate × traffic*. PDF export is the most tempting to build because "paid page has no download button" feels broken, but in practice the buyer just wants the URL to email to their dev; a copy-link + "print to PDF" from the browser gets us 90% of the perceived value at 1% of the cost. Agency portal and monitoring are pure post-PMF bets. Playwright escalation can wait until we see the first "your scan missed our React app" refund request — that is the empirical signal, not a guess. The benchmark dataset is a marketing asset, not a product feature. The brutal rule: if it doesn't appear on the path between `/scan` submit and Stripe success page, it doesn't ship.

A3.risk: Skipping PDF export may cost us the first wave of agency buyers who literally won't share a URL with their client — mitigate by detecting `?ref=agency` UTM and emailing the report HTML inline as a fallback.

---

**A4: Three pieces of infra debt will bite before 50 buyers, in this order: (1) scan-in-request-handler (already covered in A2), (2) Stripe webhook not wired (covered in A1), (3) SQLite-on-Vercel-serverless.**

The SQLite problem is sneaky: it works fine in dev with one process, but on Vercel each function invocation may get a different container, so writes disappear and reads return stale rows. Cheap fixes, in order of preference:
- **Cheapest (0 lines changed in app code):** ship SQLite *only* if we deploy to a single long-running box (Railway free credit, Fly.io free tier, or a $4/mo Hetzner VPS) instead of Vercel serverless for the API routes. Keep Vercel for the static pages.
- **Next cheapest (~2 hours):** flip `DATABASE_URL` to Neon Postgres free tier (no code changes if we used Prisma correctly — which we did). 512MB holds ~50k scans comfortably.
- **Never do this early:** migrate to Turso/libSQL edge replicas. Premature.

Separately, instrument Sentry (free tier, 5k events/mo) *today* — without it, a 504 on the scan endpoint looks identical to a 200 from the logs and we'll lose buyers silently. Sentry takes ~10 minutes to wire into Next.js.

A4.risk: If we keep SQLite on Vercel past the first 10 paid buyers, we'll have data loss in production that we cannot reproduce locally — and that's the kind of bug that ends an MVP.

---

**A5: A "$29 hand-graded sample report + Stripe Payment Link" LinkedIn DM push — 50 targeted DMs to founders of B2B SaaS agencies ($5–50M ARR), 5 days, ~$0 spend.**

Concrete recipe:
1. Pick 10 well-known B2B SaaS sites (Linear, Vercel, Webflow, Attio, Cal.com, etc.), run our real scan against each, hand-pick the 3 most interesting ones, publish the **full PDF-grade report as a public blog post** at `/examples/<company>-readiness-report` — this is the trust asset.
2. Create a real Stripe Payment Link for $29 that emails the buyer a copy of a *fresh* scan of their own URL (manual fulfillment this week, automated next week once A1 ships). No code needed.
3. 50 LinkedIn connection requests → 50 DMs using the pattern: "I just published a free audit of [Company X]'s site — scored 62/100 with 3 specific fixes in the [Structured Data] category. Want me to run one on [Prospect's Company] for $29? Takes 10 minutes."
4. Track three numbers in a spreadsheet: **DM-to-reply rate** (target ≥20%), **reply-to-pay rate** (target ≥15%), **time-to-first-paid** (target ≤72 hours from first DM).
5. Decision rule after 5 days: if <3 sales, the offer or the audience is wrong (reword, retarget). If 3–7 sales, the $29 price is validated — proceed to ship A1 (Stripe webhook) and turn the manual fulfillment into the real product. If 8+ sales, the offer is undersold and we re-test at $79 the next week.

This costs zero engineering, zero ad spend, ~6 hours of human time, and produces the first real revenue signal in the MVP's life. It's exactly the experiment Round 1 A12 described, but now with the live product as backup instead of as the test.

A5.risk: The 50 DMs may produce 0 sales simply because of list quality, not pricing — we need to pre-segment and only DM founders whose site we can visibly demonstrate a flaw on (e.g., "no JSON-LD on your pricing page"), otherwise the reply rate dies on "who is this?" skepticism.

---

WROTE INTERVIEW-ANTIGRAVITY-ROUND2.md