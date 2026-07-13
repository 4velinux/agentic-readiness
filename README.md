# Agentic & LLM Readiness Platform

A paid website-audit SaaS that diagnoses whether a business website is
**findable, extractable, structured, understandable, trustworthy, and
recommendation-ready** for AI agents and large language models.

**Core promise** — We do not promise AI rankings. We diagnose the
machine-understanding path of your site. SEO tools check keywords. GEO tools
check brand mentions. We audit the path *between* them.

**Core workflow** — Search → Select → Extract → Structure → Understand → Trust → Recommend

## Repo Layout

```
agentic-readiness/
├── docs/                    # product & engineering docs
│   ├── 00-PROJECT-BRIEF.md
│   ├── 01-MVP-SPEC.md
│   ├── 02-PARALLEL-WORKSTREAMS.md
│   ├── 03-SCORING-MODEL.md
│   ├── 04-TECHNICAL-ARCHITECTURE.md
│   ├── INTERVIEW-ANTIGRAVITY.md
│   ├── INTERVIEW-CLAUDE.md
│   ├── INTERVIEW-CODEX.md
│   └── INTERVIEW-SYNTHESIS.md
├── examples/
│   └── sample-report.json
├── prompts/
│   ├── business-understanding.md
│   ├── originality-voice.md
│   └── recommendation-readiness.md
├── schemas/
│   ├── page-extraction.schema.json
│   ├── report.schema.json
│   └── score.schema.json
├── tasks/
│   ├── IMPLEMENTATION-BACKLOG.md
│   └── CODEX-START-PROMPT.md
├── web/                     # ← Next.js app (created in build phase)
├── INTERVIEW-BRIEF.md
├── README.md
├── LICENSE
└── .env.example
```

## Status — MVP complete and shippable

The working product lives in [`web/`](web/) (see its README to run it).

- [x] Next.js 15 app skeleton
- [x] Crawler + extractor (Cheerio; SSRF-guarded, 2 MB body cap)
- [x] Database & API (Prisma/SQLite, scan → report REST endpoints)
- [x] Deterministic 8-category scoring engine (decided A7 weights)
- [x] AI analysis — mock by default, real OpenAI + Anthropic providers with fallback
- [x] Frontend (landing, scan form, teaser + paid report, checkout)
- [x] Payments — live Stripe Checkout + signature-verified webhook, dev-bypass for local demo
- [x] Security criticals closed (SSRF, rate limiting, prod paywall guard, headers)
- [x] End-to-end verified on public sites (example.com, stripe.com)

Run it: `cd web && cp .env.example .env && npm install && npx prisma generate && npx prisma db push && npm run dev`

## Tech Stack (decided)

- Next.js 15 (App Router) + TypeScript
- Tailwind CSS + shadcn/ui
- Prisma + SQLite (Postgres-ready via docker-compose)
- Cheerio for HTML parsing; Playwright only if cheerio is insufficient
- BullMQ-style queue, in-process for MVP (SQLite-backed)
- Stripe Checkout (key from `.env`, dev-mode paid toggle)
- LLM provider abstraction: Mock → OpenAI → Anthropic

## Hosting (recommended)

Vercel for Next.js, Neon for Postgres (when ready), Upstash for the worker
queue. Single deploy unit. Free-tier friendly for the first 1000 users.

## How to contribute

Read `INTERVIEW-BRIEF.md` first. Read the 12 questions. Read the answers from
antigravity, claude and codex in `docs/`. Read `INTERVIEW-SYNTHESIS.md` for the
decisions we made based on those answers.

Then pick a workstream and start at Epic 1 in `tasks/IMPLEMENTATION-BACKLOG.md`.
