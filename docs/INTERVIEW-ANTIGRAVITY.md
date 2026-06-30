A1: "Find out if your website is actually readable by AI — and what to fix before your competitors do."
A1.why: The brief explicitly forbids promising AI rankings and wants an audit-report tone, so the line frames the product as diagnosis + fix, not a ranking guarantee. "Readability" maps cleanly onto the 6-stage workflow (extractable → structured → understandable → trustworthy → recommendable) and "before your competitors do" supplies urgency for the B2B buyer without making a ranking claim. Concrete, concrete — and it fits the existing hero pattern of "audit" rather than "rank tracker."
A1.risk: "Readable by AI" is a vague phrase that savvy buyers may dismiss as buzzwordy unless the page immediately shows the 8-category score to prove it.

A2: Founders of B2B service businesses (agencies, consultancies, SaaS with $1k–$100k MRR).
A2.why: They control the site, have budget under $200 and feel urgency because AI answer engines are already deflecting their inbound. Agencies and SaaS marketing leads matter as a second tier but they delegate decisions and slow procurement; a founder can self-serve enter a URL and pay the same day. Founders are also the persona who publicly share audit results, seeding organic growth.
A2.risk: Founders are notoriously price-sensitive and treat $49 reports as "nice-to-have" — conversion may stall under 2% unless the teaser is genuinely sharable.

A3: "Will this actually move my rankings in ChatGPT? / No — and we don't measure that."
A3.why: Every AI-SEO tool gets asked about rankings; the brief itself sets up this exact minefield ("we're not promising AI rankings"). Putting the disclaimer at the top, framed as an honest no, builds trust and pre-empts the #1 refund reason. It also lets us define what the report *does* measure (machine-readability, extractability, trust) in plain English.
A3.risk: Admitting you don't measure the thing the buyer secretly wants may push price-sensitive visitors to competitors who lie more confidently.

A4: (1) Public Site + Scan Engine core flow, (2) Payments + Paid Report unlock, (3) Scoring Engine (the deterministic 8-category model, no LLM).
A4.why: The brief's MVP goal is literally "scan site → teaser → pay → report in 14 days," which means the only epics that produce revenue are the scan pipeline, the Stripe unlock, and the scoring that fills the PDF. AI Analysis, persistent monitoring, agency portal, and SSO are explicitly non-goals in `01-MVP-SPEC.md` — they would burn the 14-day budget. Deferring the LLM call until after payment is collected also protects margin.
A4.risk: Shipping without AI commentary makes the report feel like a checklist, which lowers perceived value and may cap willingness-to-pay near $19 instead of $49+.

A5: $29 USD for the full report.
A5.why: The teaser is free, so the upgrade must feel like a small, no-brainer impulse purchase for a B2B founder scanning their own site. $29 clears the "expense-report noise" threshold for agency buyers and converts roughly 3–4× better than $79 in untested impulse funnels, while still beating LLM inference cost at ~$0.10–$0.30 per report. Slot it next to a $19 PDF-only and $99 with-monitoring tier so the $29 is the obvious middle.
A5.risk: $29 leaves thin margin once Stripe + LLM + crawl bandwidth are netted out, and price-anchoring too low makes a later price increase feel like a betrayal to early buyers.

A6: Free teaser reveals: overall score (0–100) + the 8 category bars + the top 3 findings names. It hides: the per-finding "why it matters" copy, the recommended fixes, the trust/originality evidence detail, the PDF, and anything category scoring below 60.
A6.why: This is the classic 80/20 split — the buyer sees enough to know "yes, this site has problems, and the audit knows which ones," but cannot act without paying. Specifically hiding sub-60 category detail forces buyers whose score looks bad (the majority) to pay for the prescription. This split also maps onto the brief's positioning: diagnosis is free, remediation is paid.
A6.risk: Hiding too much under the 60-point threshold can make the teaser feel like a lead-gen trick and trigger the "gated junk report" reputation that already plagues the SEO-tool space.

A7: Slightly off. I'd rebalance to: Discoverability 10, Agent Access 10, Extract Readiness 15, Structured Facts 15, LLM Understanding 15, Originality & Voice 15, Trust & Evidence 15, Recommendation Readiness 5 (still summing to 100). Bump Originality/Voice and Trust/Evidence from 10 to 15; cut Recommendation Readiness from 10 to 5 and Discoverability from 15 to 10.
A7.why: Discoverability partly duplicates Agent Access, and "Recommendation Readiness" is downstream of Trust + Originality + Understanding — over-weighting it double-counts. Originality and Trust are the two categories most ignored by legacy SEO tools and the two that most directly decide whether an LLM recommends the brand; that is where the audit's perceived value (and willingness-to-pay) actually lives. Recommendation Readiness is real but is a synthesis score, not an independent lever.
A7.risk: Bumping Originality and Trust increases dependence on subjective LLM judgment, which inflates non-determinism and makes scores harder to reproduce across runs.

A8: Add a JSON-LD `Organization` (and `FAQPage` / `Product` / `Service` where applicable) block to every key page.
A8.why: Structured data is the single change with the highest leverage because it (a) feeds category #4 (Structured Fact Capture, 15 pts), (b) materially lifts #3 Extract Readiness by giving parsers a clean fact map, and (c) is the one thing LLMs and AI agents cite verbatim when they recommend. It is also the cheapest fix a non-technical founder can ship in a day via a tag-manager snippet, which makes the recommendation immediately actionable — and actionability is what makes an audit worth paying for.
A8.risk: Many sites already have partial or invalid schema, and "just add JSON-LD" can spawn spammy `FAQPage` markup that Google explicitly downgrades — we'd need to scope the advice carefully.

A9: Cheerio for the MVP, with Playwright as a tier-2 option behind a `RENDER_MODE=playwright` flag (not the default).
A9.why: Roughly 80% of B2B marketing sites (including the founder/agency target buyer) ship server-rendered or statically-generated HTML that Cheerio can fully parse in <2s and at a fraction of the memory cost. Playwright is required only for JS-heavy React/Next apps and competitor comparison pages, so making it opt-in keeps the default fast and cheap while still letting us truthfully say "we can render your site." Default Cheerio also keeps Vercel function memory and cost in check for the 14-day MVP window.
A9.risk: Sites that render client-side will silently get a low Extract-Readiness score that misleads the buyer, and Playwright on serverless is its own reliability nightmare — that edge case must be flagged clearly in the report.

A10: Make it skippable behind a feature flag (`AI_ANALYSIS_ENABLED=true`) and ship the MVP in `AI_MOCK=true` mode by default — no LLM API key required to go live.
A10.why: The brief asks the question precisely because shipping should not depend on OpenAI/Anthropic keys, rate limits, or upfront spend. Deterministic scoring + a templated mock already produces a usable, payable report; the LLM pass is a value-add, not a critical path. A feature flag lets us turn on real AI commentary the day we decide to absorb the cost, without redeploying the app.
A10.risk: If the mock stays on too long, the product looks like every other checklist tool and the "LLM & Agentic" branding rings hollow — we need a hard deadline (e.g., 30 days post-launch) to flip the flag.

A11: Distribution — no one is searching for "agentic readiness audit" yet, and incumbents (Ahrefs, Semrush, BrightEdge) can bolt on a checklist view in a single sprint.
A11.why: The product is technically defensible for ~3 months, not strategically defensible. With no SEO keyword volume, no agency channel, no marketplace listing and no community presence, the only path to the first 50 paying users is founder-led outbound and one good launch post — both slow and not in the scaffold. Incumbents already own the inbox of every buyer we'd target.
A11.risk: Even a great report dies at zero revenue if the launch post, 5 case studies, and 100 warm-outbound emails aren't written before we declare "MVP done."

A12: A no-code landing page (Carrd or a single Next.js route) with the URL-scan input, a hand-graded sample report (one real audit of a well-known site, screenshot of the PDF), and a $29 "buy now" Stripe link — drive 200 targeted visitors from a single LinkedIn post + 30 cold DMs to agency/founder ICPs, measure scan → pay conversion.
A12.why: Validates the only two unknowns that matter: do the words on the hero make the right person click, and will they pay $29 without a logged-in account, dashboard, or PDF generator in front of them? Both answers come back inside 3–5 days at <$100 ad spend and zero engineering. If conversion is under 1–2%, the MVP hypothesis is dead before any code is written.
A12.risk: A self-serve landing page can't validate whether the *full* report experience (PDF, multi-page breakdown) is worth more than $29, so a passing test at $29 may still fail at a $99 price tier.

WROTE INTERVIEW-ANTIGRAVITY.md
