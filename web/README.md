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

## Production

- Postgres: change `provider` in `prisma/schema.prisma` to `postgresql` and update `DATABASE_URL`.
- Stripe: set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`. Implementation lives in `src/server/payments.ts`.
- AI: set `LLM_PROVIDER=openai` (or `anthropic`) plus the relevant API key. Real provider implementations live in `src/lib/ai/openai.ts` and `anthropic.ts`.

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
