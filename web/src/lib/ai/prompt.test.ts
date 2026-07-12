import { describe, it, expect } from "vitest";
import { parseAnalysis, buildUserContent } from "./prompt";
import type { PageExtraction } from "../crawl/extract";

const validAnalysis = {
  business: {
    business_summary: "A SaaS analytics tool.",
    category: "saas",
    target_customers: ["marketers"],
    services: [],
    products: ["dashboard"],
    geographies: [],
    differentiators: [],
    ambiguities: [],
    missing_facts: [],
    hallucination_risks: [],
    confidence: 0.8,
  },
  originality: {
    originality_score: 7,
    voice_summary: "Distinct.",
    generic_patterns: [],
    distinctive_patterns: [],
    weak_phrases: [],
    rewrite_recommendations: [],
    confidence: 0.6,
  },
  recommendation: {
    would_recommend: "yes",
    confidence: 0.7,
    best_fit_queries: ["analytics tools"],
    reasons_to_recommend: ["clear offering"],
    reasons_not_to_recommend: [],
    missing_evidence: [],
    likely_ai_summary: "An analytics SaaS.",
    recommendation_blockers: [],
    priority_fixes: [],
  },
};

describe("parseAnalysis", () => {
  it("parses a plain JSON object", () => {
    const out = parseAnalysis(JSON.stringify(validAnalysis));
    expect(out.business.category).toBe("saas");
    expect(out.recommendation.would_recommend).toBe("yes");
  });

  it("strips a ```json code fence", () => {
    const fenced = "```json\n" + JSON.stringify(validAnalysis) + "\n```";
    const out = parseAnalysis(fenced);
    expect(out.originality.originality_score).toBe(7);
  });

  it("extracts JSON embedded in surrounding prose", () => {
    const noisy = `Here is the analysis:\n${JSON.stringify(validAnalysis)}\nDone.`;
    const out = parseAnalysis(noisy);
    expect(out.business.confidence).toBe(0.8);
  });

  it("throws on invalid shape (missing fields)", () => {
    expect(() => parseAnalysis('{"business": {}}')).toThrow();
  });

  it("throws on non-JSON", () => {
    expect(() => parseAnalysis("not json at all")).toThrow();
  });
});

describe("buildUserContent", () => {
  it("caps clean_text and is valid JSON", () => {
    const ext = {
      url: "https://example.com",
      status_code: 200,
      metadata: { title: "T", description: "D", canonical: null, noindex: false },
      headings: { h1: ["H1"], h2: [], h3: [] },
      json_ld: [],
      links: [],
      clean_text: "x".repeat(10000),
      detected_facts: { emails: [], phones: [], socials: [] },
    } as PageExtraction;
    const parsed = JSON.parse(buildUserContent(ext));
    expect(parsed.clean_text.length).toBeLessThanOrEqual(6000);
    expect(parsed.url).toBe("https://example.com");
  });
});
