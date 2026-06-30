# Parallel Workstreams

This project should be built in parallel by separate AI agents or developers.

## Workstream A — Frontend

Owner: Frontend Agent

Build:
- Landing page
- URL scan form
- Pricing cards
- Report preview page
- Locked report UI
- Full report UI
- Dashboard shell

Inputs:
- `docs/01-MVP-SPEC.md`
- `schemas/report.schema.json`

Outputs:
- React components
- Page routes
- UI states
- Loading/error states

## Workstream B — Crawler & Extractor

Owner: Crawler Agent

Build:
- URL normalization
- robots.txt fetcher
- sitemap fetcher
- homepage fetcher
- HTML parser
- clean text extractor
- schema extractor
- metadata extractor
- heading/link extractor

Inputs:
- `docs/workstreams/crawler-extractor.md`
- `schemas/page-extraction.schema.json`

Outputs:
- Extraction JSON
- Tests with sample HTML

## Workstream C — Scoring Engine

Owner: Scoring Agent

Build:
- Deterministic scoring functions
- Score category weights
- Explainable score output
- Thresholds and severity mapping

Inputs:
- `docs/workstreams/scoring-engine.md`
- `schemas/score.schema.json`

Outputs:
- Score JSON
- Finding JSON
- Unit tests

## Workstream D — AI Analysis

Owner: AI Agent

Build:
- LLM provider abstraction
- Prompt execution
- Structured output parsing
- Business understanding evaluation
- Originality & voice evaluation
- Recommendation readiness simulation

Inputs:
- `prompts/*.md`
- `schemas/ai-analysis.schema.json`

Outputs:
- AI analysis JSON
- Prompt templates
- Mock provider for local testing

## Workstream E — Payments & Reports

Owner: Monetization Agent

Build:
- Stripe checkout
- Stripe webhook
- Paid unlock
- Full report generation
- PDF export
- Email delivery placeholder

Inputs:
- `docs/workstreams/payments-reports.md`
- `schemas/report.schema.json`

Outputs:
- Payment flow
- Report flow
- PDF generator

## Workstream F — Database & API

Owner: Backend Agent

Build:
- Prisma schema
- API routes
- Scan lifecycle
- Report lifecycle
- Background job design
- Error handling

Inputs:
- `docs/workstreams/database-api.md`

Outputs:
- Database schema
- API endpoints
- Typed services

## Suggested Parallel Order

Start immediately:
- A Frontend
- B Crawler & Extractor
- F Database & API

Then:
- C Scoring Engine
- D AI Analysis

Then:
- E Payments & Reports
