# Workstream: Crawler & Extractor

## Goal

Build the module that fetches a website and extracts machine-readable information.

## Required Functions

- normalizeUrl(input)
- fetchRobotsTxt(domain)
- fetchSitemap(domain)
- fetchHtml(url)
- parseHtml(html)
- extractMetadata(html)
- extractHeadings(html)
- extractJsonLd(html)
- extractLinks(html)
- extractCleanText(html)
- detectNoIndex(html)
- detectCanonical(html)
- detectContactDetails(text)
- detectTrustSignals(text)
- detectFaqSections(html)
- detectPricingSections(text)

## Output

Must return `PageExtraction` matching:

`schemas/page-extraction.schema.json`

## Acceptance Criteria

- Handles invalid URLs.
- Handles missing robots.txt.
- Handles missing sitemap.xml.
- Handles redirects.
- Handles non-200 status codes.
- Extracts clean text from normal HTML.
- Extracts JSON-LD when present.
- Unit tests use fixture HTML.
