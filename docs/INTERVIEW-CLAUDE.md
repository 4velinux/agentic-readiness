A1: "Get an LLM & AI-agent readiness audit of your website in 60 seconds — see exactly what's blocking ChatGPT, Perplexity, and AI agents from finding, trusting, and recommending you."
A1.why: The one-liner must (a) name the thing (audit), (b) name the buyer pain in their language (LLMs/agents can't find/recommend you), and (c) promise a fast concrete deliverable, not rankings. "Audit" frames it as a professional assessment, not an SEO gimmick.
A1.risk: If "AI agents" reads as hype to non-technical marketers, the line loses the B2B audience before the hero CTA fires.

A2: B2B SaaS marketing lead (Head of Growth / Demand Gen at a 10–100-person SaaS company). They control a website budget, feel the ChatGPT-referral traffic drop, and can buy a $200 tool on a credit card without procurement.
A2.why: Agencies won't pay for a self-serve tool they'll resell; founders are too distracted. A SaaS marketing lead has both the felt pain ("why aren't we in AI answers?") and the discretionary budget for a single-seat audit product.
A2.risk: If we build for SaaS PMM and it turns out the real buyer is an agency running audits on 50 client sites, our self-serve UX is the wrong shape and we waste the first 90 days.

A3: "Will this get me ranked in ChatGPT?" → "No tool can promise that, and we don't. We measure whether your site is machine-readable, structured, and evidence-rich enough for an AI to confidently cite and recommend you. The audit tells you the gap; whether an LLM cites you depends on its model, your category, and your competition."
A3.why: This is the first objection every visitor has, and it must be defused above the fold. Answering it explicitly (with the disclaimer in the brief) builds trust faster than features and avoids the "snake-oil SEO tool" perception that kills conversion.
A3.risk: By being too explicit about non-promises, we may under-sell to buyers who want a magic-bullet promise and won't convert no matter what we say.

A4: Epic 3 (Crawler & Extractor) + Epic 5 (Scoring) + Epic 7 (Payments) — plus just enough of Epics 1, 2, 4, 8 to glue them together. The MVP is not the full report; it's "URL in → teaser + Stripe paywall → paid full report."
A4.why: Without the crawler and the scoring, there is nothing to sell. Without payments, there is no revenue. The other epics (PDF, monitoring, teams, AI depth) are post-launch. Epic 6 (AI Analysis) can ship as a thin wrapper around a single prompt in v1.
A4.risk: Cutting Epic 6 too thin makes the "LLM readiness" promise feel like rebranded SEO checks, and the report won't feel differentiated enough to justify payment.

A5: $29 for a single-site audit, $79 for a 5-site bundle. $29 is the lowest price that (a) signals "real product, not free toy," (b) leaves room for Stripe fees + ~$0.50 of LLM cost per scan, and (c) is below the procurement threshold for impulse purchase.
A5.why: B2B marketers routinely expense $29 tools. Anything below ~$20 attracts curiosity-click non-buyers; anything above $99 triggers a stakeholder conversation the buyer can't close alone. $29 is the sweet spot for the first 14-day launch.
A5.risk: At $29 with any non-trivial LLM cost, gross margin is thin; if AI inference costs spike or scan volume is low, the unit economics don't work until we add a higher tier.

A6: Teaser reveals: the overall score (0–100), the single worst category, and the top 1 finding. Everything else — the other 7 category scores, all other findings, the business summary, the originality analysis, the recommendation readiness simulation, and the prioritized fix list — is locked. This split maximizes curiosity while protecting the part the buyer is actually paying for: the actionable diagnosis.
A6.why: Showing the score and worst category is enough to make the buyer feel "ouch, I need to know more." Showing more than one category or more than one finding leaks the substance of the report and removes the reason to pay. Showing less (just the score) feels like a toy.
A6.risk: If the worst category and top finding alone are enough for a competent marketer to act on, the paid report feels like an upsell and refund requests / bad reviews will follow.

A7: The weights are roughly right but Trust & Evidence and Structured Fact Capture are under-weighted for a B2B marketing decision. Recommend: Trust & Evidence 10→15, Structured Fact Capture 15→18, Originality & Voice 10→7, Recommendation Readiness 10→8, Agent Access 10→7. New total: 100.
A7.why: For a B2B buyer the question isn't "can a bot read us" (Agent Access) — it's "would an LLM trust us enough to cite us in front of its user" — which is dominated by evidence and structured facts. Originality and recommendation readiness matter, but they're outputs of the first two, not independent levers.
A7.risk: Bumping Trust & Evidence makes sites with weak copy but strong logos look artificially good, and SEOs will call out the scoring as gameable.

A8: Add Organization + Product/Service + FAQ JSON-LD schema to the homepage (and one key product page). One schema.org block per page is the single highest-leverage change: it directly feeds Structured Fact Capture (15→18), gives LLMs pre-parsed facts for LLM Understanding (15), and improves recommendation readiness by giving the model citation-ready evidence — all in one edit.
A8.why: Every other lever requires rewriting copy, redesigning pages, or adding case studies (weeks of work). A developer can add validated JSON-LD in an afternoon, and it produces measurable lift across at least three scoring categories. It's the rare "one fix, many wins" recommendation.
A8.risk: If the schema is wrong or misleading, Google may issue a manual action and the site's search discoverability (Category 1) will drop, making our audit the cause of harm rather than help.

A9: Cheerio is enough for the MVP, with Playwright behind a feature flag for known JS-heavy sites. Most B2B marketing sites (the target buyer) are server-rendered or statically generated and yield perfectly to Cheerio. Playwright adds 10x the runtime cost and a deployment headache (browser binaries on Vercel) that we don't need on day one.
A9.why: The audit's value comes from what we extract (titles, schema, headings, clean text, links) — all of which are in the static HTML. JS-only sites are a real but minority segment we can route to Playwright only when Cheerio returns <500 chars of clean text, keeping the default path fast and cheap.
A9.risk: The first 5 high-profile prospects we demo against are all Next.js / Webflow sites that render client-side; we conclude "Cheerio doesn't work" and waste two weeks adding Playwright prematurely.

A10: Make it skippable behind a feature flag and default to OFF. The report must be fully usable with just deterministic extraction + rule-based scoring. The AI layer is a v1.1 enhancement that adds richness to the "LLM Understanding" and "Recommendation Readiness" sections, but the MVP can ship — and be paid for — without it.
A10.why: Shipping without an LLM dependency means (a) no API key to provision, (b) no per-scan cost during free-tier abuse, (c) no prompt-injection or hallucination liability in v1, and (d) we can launch and validate willingness-to-pay before adding the most expensive and least reliable component.
A10.risk: Without AI Analysis the "LLM Readiness" name feels like marketing bait; early adopters churn after one paid report because the depth doesn't match the category label.

A11: The category itself doesn't exist in buyers' heads yet. "AI readiness audit" is a phrase we invented; most marketers still file this under "SEO." Without a category-creating launch (named report, public benchmark, press moment) we end up as a feature someone else bolts onto an existing SEO suite — and they have 100x our distribution.
A11.why: Every indie tool that failed to define its category lost to the incumbent that added it as a checkbox. We have ~14 days of funding-grade attention to claim the term; if we don't, Ahrefs/Semrush/MarketMuse ship "AI readiness score" in a quarter and we're a footnote.
A11.risk: Even with a category-creating launch, if the output isn't visibly better than what an SEO consultant charges $500 for, the launch gets clicks but no paid conversions.

A12: A $0 "Free AI Readiness Score" landing page (no signup, no email — just URL in, score out) + a $100 paid targeted ad spend on LinkedIn / X aimed at "Head of Growth" at B2B SaaS companies, measured by % of scan-page visitors who click "Pay $29" within 7 days. Target signal: ≥2% scan-to-pay click rate. If we hit it, the demand is real and we build the full product; if we don't, we have a 5-day answer instead of a 5-month one.
A12.why: This is the cheapest possible funnel that tests all three unknowns simultaneously (does the category resonate, does the score feel valuable, will anyone pay $29 for the full report). It can be live in 48 hours with a Cheerio-only stub and a Stripe link, and costs less than one day of an engineer's time to validate or kill.
A12.risk: The teaser page might attract SEO-spam bots and curiosity-scrollers who never had intent to pay, polluting the click-rate signal and making us wrongly kill a real idea.