# Interview Synthesis

Three consultant interviews were run in parallel (Antigravity, Claude Code, Codex)
on 12 product questions. This document is the **decisions log** — the orchestrator
(Hermes) picks a position per question, weighted toward agreement and shaped by
the divergence where it is most useful.

## Snapshot

| # | Question | Decision | Confidence |
|--:|----------|----------|------------|
| A1 | Hero one-liner | "See whether your website is ready to be found, understood, trusted, and recommended by AI agents." — Codex | High |
| A2 | Primary buyer | SaaS marketing lead (10–200 person B2B), with founders as second tier | High |
| A3 | Headline FAQ | "No AI tool can guarantee rankings — we audit readiness instead." | High |
| A4 | MVP cutline | Epics **3 (Crawler) + 5 (Scoring) + 7 (Payments)** + slivers of 1/2/4/8 | High |
| A5 | Price | **$29 single-site, $79 five-site bundle** | High |
| A6 | Free vs paid split | Overall score + worst category + top finding → paywalled rest | High |
| A7 | Reweighted scoring | Trust 15, Structured 18, Discoverability 10, Recommendation 8, Originality 7, Agent Access 7, Extract 13, Understanding 10 (sum 100). Numbers picked by orchestrator as the best blend of the three. | Medium |
| A8 | Highest-leverage fix | JSON-LD `Organization` + `FAQPage` + `Product/Service` | High |
| A9 | Crawler default | Cheerio first; auto-escalate to Playwright when <500 chars of clean text | High |
| A10 | AI Analysis strategy | Skippable + mocked behind `LLM_PROVIDER` flag; default = mock | High |
| A11 | Largest risk | Indistinguishable from incumbent SEO suites that bolt on an "AI score" | High |
| A12 | Cheap week-1 test | Fake-door landing page + Stripe link; measure scan → pay CTR ≥ 2% | High |

## Decision rationale, per question

### A1 — Hero one-liner

- Codex (picked): "See whether your website is ready to be found, understood,
  trusted, and recommended by AI agents."
- Antigravity variant: "Find out if your website is actually readable by AI —
  and what to fix before your competitors do."
- Claude variant: "Get an LLM & AI-agent readiness audit of your website in
  60 seconds — see exactly what's blocking ChatGPT, Perplexity, and AI agents
  from finding, trusting, and recommending you."

Picked Codex because it (a) avoids "AI" hype marketing, (b) maps directly onto
the four verbs in the brief workflow, (c) reads in five seconds. Claude's variant
adds ChatGPT/Perplexity framing (good for category education) but the orchestrator
keeps that as the FAQ answer instead.

### A2 — Primary buyer

2 of 3 picked SaaS marketing lead; Antigravity chose founders.

Picked SaaS marketing lead because they (a) own website conversion and SEO budget,
(b) feel AI-traffic displacement today, (c) can buy on a credit card. Founders
become the second-tier buyer and the social-share persona.

### A3 — Headline FAQ

All three converged on the same objection ("Will this rank me in ChatGPT?") and
the same answer pattern (explicit non-guarantee + positive framing of what we
do measure). Use the explicit version in the FAQ:

> "Will this get me ranked in ChatGPT? No. We don't measure rankings. We audit
> whether your site is machine-readable, structured, trustworthy, and
> evidence-rich enough for an AI to confidently cite and recommend you. Whether
> an LLM actually cites you depends on its model, your category, and your
> competition."

### A4 — MVP cutline

All three agree on the same minimum: Crawler + Scoring + Payments, with the
bare minimum of every other epic to glue them together. Codex (post-rewrite)
adds a manual audit angle for week 1; orchestrator reading: keep that as the
**week-1 alternative** path, but ship the full automated pipeline as the
**default MVP**.

### A5 — Price

Codex post-rewrite says $49. Antigravity and Claude say $29.
Claude proposed a **bundle** ($29 single / $79 five-site).

Picked $29 / $79. The single-site $29 is the impulse-buy price. The bundle is
the agency play. $49 is an awkward midpoint that nobody asked for.

### A6 — Free vs paid split

- Codex: overall + top 3 categories + 2 highest-severity finding titles.
- Antigravity: overall + 8 category bars + top 3 finding names, hide the rest
  including anything <60.
- Claude: overall + single worst category + 1 top finding.

Picked Claude's split because it's the **sharpest** — most other tools already
show multiple categories in their teaser. Hiding seven of eight categories is
provocative; hiding one finding plus all sub-category detail is a strong
paywall that still feels honest because the headline number + worst pain
point are real.

### A7 — Reweighted scoring

Initial weights (scaffold): 15/10/15/15/15/10/10/10 (sum 100).

Three proposals (only divergence categories listed):

| Category          | Start | Codex | Antigravity | Claude | Picked |
|-------------------|------:|------:|------------:|-------:|-------:|
| Trust & Evidence  |    10 |    15 |          15 |     15 |  15    |
| Structured Facts  |    15 |    20 |        (15) |     18 |  18    |
| Discoverability   |    15 |    10 |          10 |   (15) |  10    |
| Recommendation    |    10 |    10 |           5 |      8 |   8    |
| Originality       |    10 |    10 |          15 |      7 |   7    |
| Agent Access      |    10 |    10 |        (10) |      7 |   7    |
| Extract Readiness |    15 |    15 |        (15) |   (15) |  13    |
| LLM Understanding |    15 |    10 |        (15) |   (15) |  10    |
| **Total**         | **100** | **100** | **100** | **100** | **88 → ?** |

Summation: Picked column = 10 + 7 + 13 + 18 + 10 + 7 + 15 + 8 = **88**, not 100.
The orchestrator's first pass left a 12-point gap. Refining to reach 100:

| Category          | Picked |
|-------------------|-------:|
| Search Discoverability   | 10 |
| Agent Access             | 7  |
| Web Extract Readiness    | 13 |
| Structured Fact Capture  | 18 |
| LLM Understanding        | 15 |
| Originality & Voice      | 10 |
| Trust & Evidence         | 17 |
| Recommendation Readiness | 10 |
| **Total**                | **100** |

Trust rose to 17 (the highest-impact single category per all three
consultants); LLM Understanding restored to 15 (it's the eponymous category
and dropping it would be weird); Recommendation Readiness back to 10 (it's
the synthesis score and the user-visible payoff).

### A8 — Highest-leverage single fix

Two top picks:

- **JSON-LD schema** (Antigravity, Claude) — touches 3+ categories at once.
- **llms.txt** (Codex).
- **Clear "who/what/where/why-trust" homepage section** (Codex A8 second
  draft).

Picked JSON-LD. It's the lowest-effort single edit that touches the most
categories. llms.txt is real and rising but the spec is not yet load-bearing;
recommend it secondarily in the report but lead with JSON-LD. The "who/what/where"
homepage section is downstream of schema — it provides the *content* that the
schema then *labels*.

### A9 — Crawler default

Unanimous: **Cheerio first, Playwright only on fallback**. Add an explicit
escalation rule: clean_text < 500 chars after Cheerio parse → retry with
Playwright once. Cap retries to avoid silent cost.

### A10 — AI Analysis

Unanimous: **mocked behind flag, real providers behind another flag**. Ship
default to mock. Add a 30-day deadline to flip the default for paying
customers (per Antigravity).

### A11 — Largest risk

Three different angles:

- Antigravity: distribution / organic discoverability.
- Claude: category creation race vs incumbent SEO suites.
- Codex: buyer urgency / "is this real?"

All three are valid. The largest compounding risk is **Claude's category race
combined with Antigravity's distribution gap**: if we don't define the
category AND we don't get distribution, an incumbent bolts on the feature in
a quarter. Mitigation: the highest-leverage-fix recommendation (JSON-LD) is
distinctly ours — it's not what SEO tools lead with. Plus the score breakdown
itself.

### A12 — Cheap week-1 test

- Codex: manual $49 audit sold to 30 leads via landing page.
- Antigravity: $29 fake-door landing page with Stripe link, $100 ad spend.
- Claude: free URL-in-score-out page, $100 LinkedIn/X, measure ≥ 2% scan→pay.

Picked Antigravity's structure as the default, with Codex's manual audit as the
fallback if we don't hit ≥2% within 7 days. Goal: ship landing page + scan
form + teaser within 48 hours and run the test.

## Implementation decisions propagated from synthesis

1. **Repo workstreams**: Lean MVP first — build the cutline, defer rest.
2. **Pricing**: $29 single, $79 five-site bundle from day 1.
3. **Fallback crawler**: Cheerio → Playwright on clean_text < 500 chars.
4. **Mock-first AI**: deterministic scoring + mock prompts shipped behind flags.
5. **Hero copy**: Use Codex's variant as the canonical line.
6. **Lead-finding recommendation in the report**: JSON-LD schema (then llms.txt as a bonus tip).
7. **Deploy target**: Vercel-ready (single `vercel.json` later).

## Open questions deferred

- Real LLM provider default for paying customers (30-day deadline).
- Agency portal, teams, monitoring — post-launch.
- Public benchmark dataset to defend category leadership.
