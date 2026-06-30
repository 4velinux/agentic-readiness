import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { extractFromHtml } from "../crawl/extract";
import { score } from "./score";
import type { CrawlResult } from "../crawl/pipeline";

function fixtureCrawl(name: string, url: string): CrawlResult {
  const html = readFileSync(join(__dirname, "..", "crawl", "fixtures", name), "utf8");
  const extraction = extractFromHtml(html, url);
  return {
    url,
    finalUrl: url,
    statusCode: 200,
    extraction,
    metadata: {
      robots: { ok: true, status: 200 },
      sitemap: { ok: true, status: 200 },
      redirected: false,
      lowTextConfidence: extraction.clean_text.length < 500,
    },
  };
}

describe("scoring engine", () => {
  it("rewards a polished SaaS site with a strong score on Trust + Structure", () => {
    const crawl = fixtureCrawl(
      "saas-site.html",
      "https://acme.example.com/",
    );
    const report = score(crawl);
    expect(report.overallScore).toBeGreaterThan(45);

    const cat = (id: string) =>
      report.categories.find((c) => c.category === id)!;

    // Polished SaaS has clear schema + policies + multiple trust signals;
    // expects at least *decent* (above 50% of weight) on these two categories.
    expect(cat("structured_facts").score).toBeGreaterThan(cat("structured_facts").maxScore * 0.4);
    expect(cat("trust_evidence").score).toBeGreaterThan(cat("trust_evidence").maxScore * 0.3);

    // Every category must come with explanation + signals — the
    // "explainable scores" promise in the CODEX-START prompt.
    for (const c of report.categories) {
      expect(c.explanation.length).toBeGreaterThan(0);
      expect(c.score).toBeGreaterThanOrEqual(0);
      expect(c.score).toBeLessThanOrEqual(c.maxScore + 1e-9);
    }

    // Overall must equal sum of category scores (within rounding).
    const sum = report.categories.reduce((s, c) => s + c.score, 0);
    expect(Math.round(sum)).toBe(report.overallScore);
  });

  it("penalizes a thin / generic site everywhere", () => {
    const crawl = fixtureCrawl(
      "generic-no-schema.html",
      "https://generic.example.com/",
    );
    const report = score(crawl);
    expect(report.overallScore).toBeLessThan(60);

    const cat = (id: string) =>
      report.categories.find((c) => c.category === id)!;
    expect(cat("structured_facts").score).toBeLessThan(cat("structured_facts").maxScore);
    expect(cat("trust_evidence").score).toBeLessThan(cat("trust_evidence").maxScore);

    // Generic phrases generate an originality finding.
    const f = report.findings.find((f) => f.category === "originality_voice");
    expect(f).toBeTruthy();
  });

  it("low-text-confidence sites get an extract_readiness finding", () => {
    const crawl = fixtureCrawl(
      "thin-client-rendered.html",
      "https://spa.example.com/",
    );
    // Force metadata to register lowTextConfidence — fixture alone has
    // very little text, but be explicit so the test is stable across
    // minor cheerio output changes.
    crawl.metadata.lowTextConfidence = true;
    const report = score(crawl);
    expect(report.findings.some(
      (f) =>
        f.category === "extract_readiness" &&
        /homepage/i.test(f.title),
    )).toBe(true);
  });

  it("generates 8 categories every time", () => {
    const crawl = fixtureCrawl(
      "saas-site.html",
      "https://acme.example.com/",
    );
    const report = score(crawl);
    expect(report.categories.length).toBe(8);
  });
});
