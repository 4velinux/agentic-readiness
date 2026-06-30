A1: "See whether your website is ready to be found, understood, trusted, and recommended by AI agents."
A1.why: This promises readiness, not rankings. It maps directly to the scaffold's workflow and keeps the audit-report framing clear. It is plain enough for a buyer to understand in five seconds.
A1.risk: It may still sound abstract unless the page quickly shows a sample report.

A2: SaaS marketing lead.
A2.why: They already own website conversion, content, SEO, and competitive positioning, so this fits an existing budget and workflow. Founders care but are less repeatable buyers, and agencies are better as a later channel after the report format proves itself. The SaaS marketing lead is also most likely to pay for a diagnostic without needing procurement.
A2.risk: Narrowing to SaaS may miss early agency buyers who could generate volume.

A3: "Does this guarantee my company will appear in ChatGPT, Perplexity, or Google AI answers? No; it audits whether your site gives AI systems enough accessible, structured, specific, and trustworthy information to understand and recommend you."
A3.why: This handles the most dangerous expectation before purchase. It also turns the limitation into the actual product category: readiness. Clear expectation-setting reduces refunds and support noise.
A3.risk: The answer may reduce impulse purchases from buyers who want a ranking promise.

A4: Ship Epic 2 Frontend, Epic 3 Crawler & Extractor, and Epic 8 Reports first, with a manual Stripe Payment Link or thin checkout path folded into the report unlock.
A4.why: The first paid proof is a user entering a URL, seeing a credible teaser, and unlocking a useful report. Full database/API, AI analysis, and polished scoring can be thin behind the scenes for the first 14 days. If formal Stripe webhooks are mandatory, replace Epic 8 with Epic 7 and make the report HTML-only.
A4.risk: This cutline creates operational debt because payment unlock and report persistence may be too manual at first.

A5: $49 for the MVP paid report.
A5.why: Below $49, support, refunds, and Stripe friction can consume the value of each sale. Above $49, the report needs stronger proof, benchmarks, or a consultative layer. $49 is high enough to validate willingness to pay but low enough for a marketing lead or founder to buy without a meeting.
A5.risk: A $49 report may anchor the product too low if agencies later expect deeper deliverables.

A6: Reveal the overall score, 2-3 sharp findings, and one visible example recommendation; hide the full score breakdown, structured facts JSON, prioritized roadmap, and all category-specific fixes.
A6.why: The teaser must prove the scan is real and site-specific. The paid report should unlock the diagnosis depth and implementation value, not just more explanation. The sharpest split is "what is wrong" for free and "exactly what to fix first" paid.
A6.risk: If the free findings are too complete, users may not need to pay.

A7: The weights are close, but I would change Trust & Evidence from 10 to 15, Structured Fact Capture from 15 to 12, Web Extract Readiness from 15 to 13, and keep the total at 100.
A7.why: For B2B marketing, recommendation confidence depends heavily on proof: customers, outcomes, team, policies, and case evidence. Structured data matters, but a schema-perfect site with weak proof still should not look highly recommendable. The rest of the model is sensible for an MVP.
A7.risk: Increasing Trust & Evidence may penalize early-stage companies with legitimate products but limited public proof.

A8: Add a clear, extractable "who we help, what we do, where we operate, and why to trust us" section on the homepage.
A8.why: This single change improves extraction, structured fact capture, LLM understanding, trust, and recommendation readiness at once. It is also cheaper than a full content redesign or technical SEO project. AI systems need concise facts and evidence more than clever positioning copy.
A8.risk: If written generically, the section could improve structure without improving distinctiveness.

A9: Cheerio is enough for the first MVP pass, with Playwright reserved for fallback scans when the homepage has too little server-rendered text or critical content is JavaScript-rendered.
A9.why: The scaffold's required extraction targets are mostly HTML, metadata, headings, JSON-LD, links, and visible text. Cheerio is faster, cheaper, and easier to test with fixtures. Playwright should exist as an escalation path, not the default crawler.
A9.risk: JavaScript-heavy sites may receive low-quality reports unless the fallback threshold is implemented well.

A10: AI Analysis should be skippable and mockable behind a flag for MVP.
A10.why: The deterministic crawler, extractor, scoring, and report can validate the business without LLM API keys. A mock provider also supports local development, tests, demos, and cost control. AI output should enrich the report, not block the paid scan path.
A10.risk: Without real AI analysis, the product may feel less differentiated from a technical SEO audit.

A11: The biggest traction risk is that buyers do not believe "LLM readiness" is urgent enough to pay for yet.
A11.why: The product category is still emerging, and many buyers will confuse it with SEO, GEO mention tracking, or generic AI hype. If the report does not connect findings to concrete business risk, it becomes interesting but not budget-worthy. The first version must make the cost of inaction obvious.
A11.risk: Market education may take longer than the MVP runway allows.

A12: In week 1, sell a $49 manual audit from a landing page to 30 targeted SaaS marketing leads and founders before building the full scanner.
A12.why: This tests the promise, buyer, price, and report value with almost no engineering. The team can manually run extraction checks, produce a short report, and learn which findings buyers care about. Ten serious conversations and three paid orders would be stronger validation than more scaffold work.
A12.risk: Manual delivery may validate consulting demand more than self-serve SaaS demand.
