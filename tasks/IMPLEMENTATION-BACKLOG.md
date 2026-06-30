# Implementation Backlog

## Epic 1 — Project Setup

- Create Next.js TypeScript app
- Add Tailwind
- Add shadcn/ui
- Add Prisma
- Add PostgreSQL config
- Add linting and formatting
- Add environment variable validation

## Epic 2 — Frontend

- Build homepage
- Build URL scan form
- Build pricing cards
- Build report preview
- Build locked sections
- Build paid report page
- Build loading and error states

## Epic 3 — Crawler & Extractor

- URL normalization
- Homepage fetch
- robots.txt fetch
- sitemap.xml fetch
- HTML parser
- metadata extraction
- schema extraction
- clean text extraction
- trust signal detection

## Epic 4 — Database & API

- Prisma schema
- POST /api/scans
- GET /api/scans/:id
- GET /api/reports/:id
- Scan lifecycle states
- Error persistence

## Epic 5 — Scoring

- Category scoring
- Finding generation
- Severity mapping
- Overall score
- Unit tests

## Epic 6 — AI Analysis

- LLM provider interface
- Mock provider
- OpenAI provider placeholder
- Anthropic provider placeholder
- Business understanding prompt
- Originality prompt
- Recommendation prompt

## Epic 7 — Payments

- Stripe checkout
- Stripe webhook
- Payment table
- Report unlock

## Epic 8 — Reports

- Free teaser report
- Paid full report
- PDF export
- Report JSON
