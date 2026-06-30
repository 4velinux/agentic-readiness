# MVP Specification

## MVP Goal

Build a web app where a user enters a URL and receives an LLM & Agentic Readiness audit.

The free version reveals a few insights. Paid users unlock the full report.

## User Flow

1. User lands on homepage.
2. User enters website URL.
3. System creates a scan.
4. System fetches homepage, robots.txt, and sitemap.xml.
5. System extracts metadata, headings, schema, links, clean text, and visible facts.
6. System calculates scores.
7. System generates a free teaser report.
8. User can pay via Stripe.
9. After payment, full report unlocks.
10. User can download PDF.

## Required MVP Features

### Public Site

- Homepage
- URL scan form
- Pricing section
- FAQ
- Report preview page

### Scan Engine

- URL normalization
- URL validation
- HTTP status check
- robots.txt fetch
- sitemap.xml fetch
- homepage fetch
- HTML parsing
- metadata extraction
- schema extraction
- heading extraction
- clean text extraction
- basic link extraction
- noindex / canonical detection

### AI Analysis

- Business summary
- Target customer detection
- Service/product detection
- Trust signal detection
- Missing information detection
- Generic writing detection
- Recommendation readiness simulation

### Report

- Overall score
- Score breakdown
- Top findings
- Locked report sections
- Paid full report
- PDF export

### Payments

- Stripe checkout
- Stripe webhook
- Paid unlock

### Admin / Ops

- Store scans
- Store pages
- Store findings
- Store payments
- Store reports
- Error logging

## Non-Goals for MVP

Do not build yet:
- full SERP tracking
- persistent monitoring
- user teams
- WordPress plugin
- Chrome extension
- agency portal
- enterprise SSO
- live multi-model ranking tests
