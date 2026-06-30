# Technical Architecture

## Recommended Stack

Frontend:
- Next.js
- TypeScript
- Tailwind CSS
- shadcn/ui

Backend:
- Next.js API routes or FastAPI
- PostgreSQL
- Prisma
- Redis / BullMQ
- Stripe
- Playwright
- Cheerio

AI:
- Provider abstraction
- OpenAI provider
- Anthropic provider
- Mock provider

## Core Services

### Scan Service

Creates scans and manages scan status.

Statuses:
- created
- crawling
- extracted
- scoring
- analyzing
- report_ready
- failed

### Crawler Service

Fetches:
- homepage
- robots.txt
- sitemap.xml
- optional top sitemap URLs

### Extractor Service

Extracts:
- title
- meta description
- canonical
- noindex
- headings
- links
- JSON-LD
- visible text
- emails
- phone numbers
- social links
- FAQ-like sections
- pricing-like sections

### Scoring Service

Combines deterministic and AI-generated signals into score output.

### AI Analysis Service

Runs prompts and returns structured JSON.

### Report Service

Builds teaser and full report.

### Payment Service

Handles Stripe checkout and webhook unlock.

## Provider Interfaces

### SearchProvider

Future interface for search simulation.

```ts
interface SearchProvider {
  search(query: string, options?: SearchOptions): Promise<SearchResult[]>
}
```

### ExtractProvider

```ts
interface ExtractProvider {
  extract(url: string): Promise<PageExtraction>
}
```

### LLMProvider

```ts
interface LLMProvider {
  generateStructured<T>(prompt: string, schema: unknown): Promise<T>
}
```

## Background Jobs

Use queues for:
- full scans
- AI analysis
- PDF generation
- email delivery
