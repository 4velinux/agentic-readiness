# Interview Brief — for agy / claude / codex

You are consulting on the MVP of an **Agentic & LLM Readiness Platform** — a
public, paid SaaS that audits whether a website is:

  findable → extractable → structured → understandable → trustworthy → recommendation-ready
  for AI agents and LLMs.

The full scaffold lives in this repository (see `README.md`, `docs/`,
`schemas/`, `tasks/`). The current best-effort decisions:

  - Repo: `4velinux/agentic-readiness` (public, GitHub)
  - Stack: Next.js 15 + TypeScript + Tailwind + shadcn/ui
  - DB:   Prisma + SQLite for MVP (Postgres later)
  - Queue: SQLite-backed in-process queue for MVP (BullMQ later)
  - Hosting recommendation: Vercel + Neon + Upstash

## Questions for the interview

Please answer each in plain English (no code) with:

  1. Recommendation
  2. Reasoning (≤3 sentences)
  3. Risk (1 sentence)

### A. Positioning & copy

1. What's the best one-liner brand promise for the home page hero? We're not
   promising AI rankings. We're promising **readiness**, like an audit report.
2. Who is the single most important buyer (founder / agency / SaaS marketing lead)?
3. What's the most effective objection-handling FAQ entry to add first?

### B. MVP cutline

4. Given the scaffold's 8 epics, which 3 epics should ship first if the goal is
   "a paying user can scan their site and pay for a usable report in 14 days"?
5. What is the MVP minimum price point for the paid report?
6. What should the free teaser reveal vs hide — the **sharpest** split?

### C. Scoring model

7. The 8-category scoring model sums to 100. Are the weights right for a B2B
   marketing decision? What would you change?
8. Which **single signal** (across categories) is the highest-leverage
   recommendation we can give any website?

### D. Technical

9. For the crawler/extractor — is Cheerio enough, or do we need Playwright?
10. Should the AI Analysis be required to run, or should it be skippable / mocked
    behind a flag so the MVP can ship without LLM API keys?

### E. Risks

11. What's the single biggest reason this MVP fails to get traction?
12. What's the cheapest test we can run in week 1 to validate demand?

## Format expected back

```
A1: <answer>
A1.why: <reasoning>
A1.risk: <one-sentence risk>

A2: ...
```

Keep each answer short. Concrete > clever.
