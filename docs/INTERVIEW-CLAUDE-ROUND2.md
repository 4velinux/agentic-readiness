# Interview Round 2 — What to Build Next

Context: Round 1 (INTERVIEW-CLAUDE.md) defined initial scope. MVP is shipped and working end-to-end. This round is about the next 30–60 days of build decisions now that the funnel exists.

---

A1: Real Stripe Checkout + a working webhook that actually flips `paid=true` on the scan. Everything else on the tech-debt list is secondary until a dollar can land in the account from a real card swipe.

A1.why: Right now the dev-bypass flow proves the funnel works but proves nothing about willingness-to-pay — every "purchase" in the smoke test costs $0 and tells us zero about real buyer behavior. Until the webhook unlocks the paid report for an actual Stripe `payment_intent.succeeded`, we have a working demo, not a working business. This is the smallest change (one Stripe product, one webhook secret, ~40 lines in `web/app/api/stripe/webhook/route.ts`) that converts every other piece of work into revenue-validated work.

A1.risk: The moment real money flows we expose ourselves to chargebacks, idempotency bugs, and the "I paid but the report didn't unlock" support ticket — none of which we have a playbook for yet.

---

A2: Three pushbacks.

(i) **Scans running inside the request handler is a Day-1 production bug, not a "wait until scale" problem.** Vercel's default function timeout on Hobby is 10s and on Pro is 60s (300s with `maxDuration`); a Cheerio scan against a real B2B site (robots.txt + sitemap + 3 pages + scoring) already takes 8–15s on the smoke test, and a JS-heavy site will exceed 60s immediately. Cutline should be: wire a fire-and-forget background worker (QStash or a single Railway worker process, ~$5/mo) BEFORE the first paid traffic, not after. Cheapest path: `fetch()` the scan completion endpoint with `wait: false` from the POST handler and have the worker write to Postgres — defer the queue, not the work.

(ii) **Single-process SQLite is more urgent than the orchestrator frames it.** The current setup will lose scans the moment Vercel spins a second concurrent lambda for a checkout or webhook — SQLite write contention plus no cross-instance file locking means we'll silently lose paid scans in the exact moment the user is staring at "Processing…". Fix: move to Neon free-tier Postgres (~5 GB, $0) in one afternoon; the Prisma datasource URL swap is the only code change needed.

(iii) **Push back on "mock-first AI default = fine."** The deterministic scoring is strong, but the report's "wow moment" — the part that justifies $29 over a free Lighthouse run — is the LLM-generated narrative summary. As long as the mock is the default, the paid report reads like a deterministic checklist. Flip the default: keep mock as the fallback if `OPENAI_API_KEY` is unset, but in production set the key and route to `gpt-4o-mini` (~$0.0008/scan). Cost at 100 scans/mo is under $0.10 — it's the cheapest perception upgrade on the menu.

A2.risk: Over-correcting on infra too early burns the first two weeks on plumbing and we still ship no paying users; the right discipline is "swap infra on Day 1 of paid traffic, not before, but also not a week after."

---

A3: Do NOT build any of the following until we have 50 paying users:

- **Tiered paywall (basic/pro/enterprise).** Two SKUs at $29 and $79 is enough signal. Tiering before we know who actually buys is guessing.
- **Agency portal / team seats / multi-user accounts.** Adds auth complexity, per-seat billing, and a UX surface that 0 of the next 50 buyers will ask for.
- **Persistent re-scan / monitoring / scheduled scans.** Buyers haven't validated the single-shot report yet; recurring value is a v2 problem.
- **PDF export.** The paid page renders the full report in HTML — that's shippable. PDF is a nice-to-have that costs ~1 day and a `pdfkit`/`@react-pdf/renderer` dependency for marginal conversion lift.
- **Playwright escalation.** Cheerio handles ≥90% of B2B SaaS sites. Wire Playwright only after we see 5+ "scan failed / 0 findings" support tickets on JS-heavy sites.
- **Real OpenAI / Anthropic provider parity.** One provider (`gpt-4o-mini`) covers 100% of v1 use cases.
- **Public benchmark dataset.** Build it from the corpus of paid scans we accumulate; launching it before we have data is empty marketing.
- **Originality & Voice scoring depth.** Round 1 already noted this category is over-weighted; cut it from 7 signals to 3 and stop investing here.
- **Real auth (NextAuth, magic links).** Use a signed `scan_id` token in the URL — paid unlock by URL is fine for v1 and saves a week of auth work.

A3.risk: Skipping PDF may cost us the executive-buyer segment who wants to forward the report to a CMO — but we'll learn that from the first 10 sales conversations, not by building it preemptively.

---

A4: **The SQLite → Postgres swap bites us first**, before Stripe, before AI, before scale. Concrete plan:

1. Provision Neon free-tier Postgres (~10 minutes).
2. Swap `provider = "sqlite"` → `"postgresql"` in `schema.prisma`, point `DATABASE_URL` at Neon.
3. Run `prisma migrate dev --name init-pg` and seed.
4. Keep SQLite as the local-dev datasource via `DATABASE_URL=file:./dev.db` in `.env.local`.

Total cost: $0/mo at <500 MB. Time: ~2 hours including migration of existing dev data. This must ship BEFORE the first real Stripe test, because the webhook will be writing paid-state rows in production and we cannot afford a "scan paid but row lost" race condition on day one.

Second-bite candidate: **the in-request scan timeout.** Mitigate cheaply by enforcing a 25s `Promise.race` ceiling on the scan inside the handler, persisting whatever partial state we have, and showing the user "Scan in progress — refresh in 30s." This buys us ~3 weeks of runway before we need QStash.

A4.risk: Postgres swap during the "first paid traffic" window is a high-stress time to touch the data layer; doing it earlier (this week) is cheap, doing it later (after our first paying customer) is a Saturday-night incident.

---

A5: **Run a 5-day, $0 paid-traffic test against the live site using Twitter/X indie-founder distribution and a $0 ad budget.** Concrete recipe:

- Day 1 (Mon): post on X / Hacker News Show HN with a screenshot of the https://example.com scan (score 46/100, 4 findings) and the headline "I scanned 20 SaaS landing pages for AI/LLM readiness — here's what the worst offenders have in common." Include the live scan URL.
- Day 2 (Tue): DM the 20 site owners whose scans ran and offer the full report for $29 with a 48-hour discount code `FIRST20` ($19). This is direct willingness-to-pay validation — they experienced the teaser, the conversion happens in DMs.
- Day 3 (Wed): add a single Stripe-backed $29 button on the paid report page; remove the dev-bypass option in production via `if (process.env.NODE_ENV === "production") return 403` in `/api/checkout`.
- Day 4 (Thu): collect the data — how many of the 20 paid, how many asked for a refund, how many asked for the report but didn't pay (price objection vs. no-budget).
- Day 5 (Fri): decide pricing ($29 / $19 / raise to $49), kill or double down.

Success threshold: **2 paying customers out of 20 outreach = 10% conversion = valid signal.** Zero paying customers out of 20 means the value prop is broken at $29 and we revisit positioning before touching code.

Cost: $0 (no ads) + ~3 hours of outreach. Compare to the alternative of building PDF export, Playwright, and a tiered paywall before validating — that's ~2 weeks of engineering against an unvalidated price point.

A5.risk: DMs to strangers convert poorly without warm context; we may get zero replies and conclude (wrongly) that there's no demand when the real failure is the cold-outreach channel.

---

WROTE INTERVIEW-CLAUDE-ROUND2.md