# Agentic & LLM Readiness — `web/`

Next.js 15 + TypeScript + Tailwind. This is the only deployed artifact.

## Quick start

```
cp .env.example .env
npm install
npx prisma generate
npx prisma db push   # creates ./prisma/dev.db
npm run dev
```

Visit:

- `http://localhost:3000` — landing
- `http://localhost:3000/scan` — scan form
- `http://localhost:3000/api/health` — health

## Testing

```
npm test                 # unit tests (extractor, scoring, categories, normalize)
npm run smoke            # end-to-end against a real URL
```

## Seed demo data

```
npm run db:seed          # inserts one unlocked demo report at demo.example.com
```

## Production

- **Postgres:** change `provider` in `prisma/schema.prisma` to `postgresql` and update `DATABASE_URL`.
- **Stripe (live):** set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Checkout uses inline pricing ($29 single / $79 bundle) — no pre-made Price ID needed. Point the Stripe webhook at `POST /api/stripe/webhook`; the handler verifies the signature and unlocks the report on `checkout.session.completed`. See `src/server/payments.ts`.
- **AI:** set `LLM_PROVIDER=openai` (or `anthropic`) plus the relevant API key and `OPENAI_MODEL` / `ANTHROPIC_MODEL`. Providers fall back to the deterministic mock on any error, so scans never break. See `src/lib/ai/`.
- **Security (must-do before public exposure):** `DEV_PAYWALL_BYPASS` must be `false` in production — the app refuses to boot otherwise. The crawler blocks SSRF (private/loopback/metadata IPs, including on redirects) and caps response bodies at 2 MB; `/api/scans` is rate-limited per IP. Security headers (CSP/HSTS/etc.) are set in `next.config.ts`.
- **PDF:** paid reports carry a print stylesheet — the "Print / Save as PDF" button opens the browser print dialog (no PDF binary needed).

## Project map

```
src/
  app/
    api/
      scans/route.ts          POST /api/scans — create scan
      scans/[id]/route.ts     GET  /api/scans/:id — status + report
      checkout/route.ts       POST/GET checkout (dev-bypass when no Stripe)
      stripe/webhook/route.ts POST Stripe webhook (placeholder)
      health/route.ts         GET /api/health
    page.tsx                  Landing
    scan/page.tsx             URL scan form
    scans/[id]/page.tsx       Teaser + paid report
    checkout/page.tsx         Pricing explainer
  lib/
    env.ts                    zod-validated env
    db.ts                     Prisma singleton
    normalize.ts              URL normalize + origin
    crawl/
      http.ts                 Fetch with timeout/redirect/error handling
      extract.ts              Pure cheerio extraction
      pipeline.ts             crawl() → PageExtraction
      fixtures/*.html         Test fixtures
    scoring/
      categories.ts           Single-source-of-truth weights
      score.ts                Deterministic scoring engine
    ai/
      types.ts                Provider + analysis types
      mock.ts                 Default deterministic provider
      openai.ts / anthropic.ts Stubs for real providers
    utils/                    ...
  server/
    scan.ts                   Lifecycle: crawl → score → AI → persist
    payments.ts               Stripe + dev-bypass
prisma/
  schema.prisma               SQLite schema (Postgres-ready)
scripts/
  smoke.ts                    End-to-end CLI smoke test
```

## Conventions

- All scores must be explainable — every category carries
  `positiveSignals`, `negativeSignals`, and `recommendations`.
- Every AI output is typed JSON; no plain string returns.
- `LLM_PROVIDER` env controls which backend serves `analyze()`. Defaults
  to `mock` — the app is fully usable without OpenAI/Anthropic keys.
- `DEV_PAYWALL_BYPASS=true` (default) lets you demo payments without
  Stripe credentials. Toggle to `false` in production.
