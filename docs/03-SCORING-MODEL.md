# Scoring Model

Total score: 100

Weights below reflect the INTERVIEW-SYNTHESIS.md A7 decision (Trust and
Structured Fact Capture weighted highest as the strongest recommendation
levers) and are the source of truth — they match
`web/src/lib/scoring/categories.ts`, which enforces the sum-to-100 invariant
at load time.

## Categories

| Category | Weight |
|---|---:|
| Search Discoverability | 10 |
| Agent Access | 7 |
| Web Extract Readiness | 13 |
| Structured Fact Capture | 18 |
| LLM Understanding | 15 |
| Originality & Voice | 10 |
| Trust & Evidence | 17 |
| Recommendation Readiness | 10 |

## 1. Search Discoverability — 10

Measures whether AI search tools are likely to discover the site for relevant queries.

Signals:
- Clear title
- Clear meta description
- Sitemap exists
- Indexable homepage
- Category terms present
- Important landing pages linked
- Branded and non-branded clarity

## 2. Agent Access — 7

Measures whether bots, crawlers, and agentic tools can access the site.

Signals:
- robots.txt accessible
- no accidental noindex
- canonical present
- homepage returns 200
- sitemap accessible
- no obvious blocking

## 3. Web Extract Readiness — 13

Measures whether extraction tools can read useful content.

Signals:
- Meaningful headings
- Visible text
- Low image-only content
- Clean page structure
- FAQ extractability
- Contact details extractable
- Service/product descriptions extractable

## 4. Structured Fact Capture — 18

Measures whether the site can be converted into useful JSON facts.

Signals:
- Company name
- Category
- Services
- Products
- Target customers
- Geography
- Proof points
- Contact details
- Schema.org markup

## 5. LLM Understanding — 15

Measures whether an LLM can explain the business accurately.

Signals:
- One-sentence clarity
- Target customer clarity
- Offer clarity
- Differentiation clarity
- Low ambiguity
- Low hallucination risk

## 6. Originality & Voice — 10

Measures whether the content sounds distinctive or generic.

Signals:
- Specific claims
- Proprietary frameworks
- Concrete language
- Non-generic positioning
- Avoids synthetic cliché patterns
- Clear brand voice

## 7. Trust & Evidence — 17

Measures whether the site provides evidence for recommendation.

Signals:
- Testimonials
- Case studies
- Client logos
- Certifications
- Founder/team info
- Press
- Reviews
- Policies
- Contact info

## 8. Recommendation Readiness — 10

Measures whether an AI assistant would confidently recommend the business.

Signals:
- Clear fit for use cases
- Enough evidence
- Clear differentiation
- Low uncertainty
- Good citation material
