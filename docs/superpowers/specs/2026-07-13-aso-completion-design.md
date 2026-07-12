# ASO Tool Completion — Design

Date: 2026-07-13
Goal: Take the existing `agentic-readiness` MVP from working demo to complete, sellable
product ("Agentic Search Optimization" audit tool). Ship in strict increments — every
increment ends with green tests, a working build, and a commit.

## Context

The repo already contains a functional MVP (see `docs/01-MVP-SPEC.md`,
`docs/INTERVIEW-ROUND2-SYNTHESIS.md`): scan → crawl → extract → deterministic 8-category
score → report, with a mock LLM provider and a dev-bypass paywall. Product decisions are
already made and documented (pricing $29/$79 one-shot, anti-ranking-promise positioning,
mock-first AI, Cheerio-first crawling). This design does not reopen those decisions; it
finishes the product against them.

## Approach

Chosen approach: complete the existing codebase in place (vs. rewrite or re-scaffold).
The scoring engine, crawler, schema, and UI are real and tested; the gaps are well-bounded
stubs. A rewrite would discard working, tested code for no benefit.

## Increments

1. **Commit in-progress work** — the uncommitted dev-bypass checkout fix + scan poller,
   verified end-to-end against a running dev server.
2. **Security criticals** (`docs/SECURITY-AUDIT.md` gates public exposure):
   - SSRF guard: block private/reserved IPs via DNS pre-resolution; http(s) only
   - Re-validate redirect targets in the crawler
   - Stripe webhook: verify signatures or reject
   - `DEV_PAYWALL_BYPASS` hard-disabled when `NODE_ENV=production` unless explicitly forced
   - 2 MB HTML response cap; per-IP rate limit on scan creation
3. **Decided scoring weights** — categories.ts moves to the INTERVIEW-SYNTHESIS A7 weights
   (Search 10, Access 7, Extract 13, Structured Facts 18, Understanding 15, Originality 10,
   Trust 17, Recommendation 10 = 100). `docs/03-SCORING-MODEL.md` and
   `examples/sample-report.json` updated to match (resolves the documented contradiction).
4. **Real LLM providers** — `openai.ts` (default `gpt-4o-mini`) and `anthropic.ts`
   implement `analyze()` using the prompts in `prompts/`, strict JSON output parsed with
   zod; on missing key or any error, fall back to the mock so the product never breaks.
5. **Real Stripe** — Checkout session creation + signature-verified webhook; when Stripe
   env is absent the dev-bypass path remains the only unlock (guarded per increment 2).
6. **Polish for sale** — `prisma/seed.ts`, API-route and orchestration tests, print
   stylesheet on the report page (print-to-PDF per round-2 "no PDF export" decision),
   README with run/deploy instructions.

## Error handling

- Crawler/LLM/Stripe failures mark the scan `failed` with a persisted error; the UI
  already renders failure states.
- All external calls carry timeouts; LLM and Stripe degrade to mock/bypass rather than 500.

## Testing

- Unit tests per increment (vitest), pattern-matched to the existing pure-function tests.
- End-to-end: dev server + `scripts/smoke.ts` + manual API-level flow
  (POST /api/scans → poll → bypass checkout → full report) verified before each commit.

## Out of scope (per round-2 no-go list)

Tiered paywall, agency portal, monitoring, PDF export binaries, Playwright escalation,
public benchmark, SSO/auth, coupons, hosting migration.
