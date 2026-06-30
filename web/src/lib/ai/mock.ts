// Deterministic mock LLM provider. Derives everything from the PageExtraction.
// No network. No randomness. Output matches real provider JSON shapes.

import type {
  AIAnalysis,
  BusinessAnalysis,
  LLMProvider,
  OriginalityAnalysis,
  RecommendationAnalysis,
} from "./types";
import type { PageExtraction } from "../crawl/extract";

export const mockProvider: LLMProvider = {
  name: "mock",
  async analyze(extraction: PageExtraction): Promise<AIAnalysis> {
    const text = extraction.clean_text || "";
    const title = extraction.metadata.title || "This website";
    const h1 = extraction.headings.h1[0] || "";
    const desc = extraction.metadata.description || "";

    return {
      business: businessFromExtraction(extraction, title, h1, desc, text),
      originality: originalityFromText(text),
      recommendation:
        recommendationFromExtraction(extraction, title, h1, desc),
    };
  },
};

function businessFromExtraction(
  ext: PageExtraction,
  title: string,
  h1: string,
  desc: string,
  text: string,
): BusinessAnalysis {
  const category = guessCategory(text);
  const summary = (desc || h1 || title).slice(0, 300) ||
    `${title} is a web project; this audit could not summarize its offering.`;

  return {
    business_summary: summary,
    category,
    target_customers: detectFromPhrases(text, [
      "for developers",
      "for marketers",
      "for agencies",
      "for teams",
      "for enterprises",
      "for founders",
      "for small business",
    ]),
    services: detectFromPhrases(text, [
      "consulting",
      "implementation",
      "training",
      "support",
      "design",
      "engineering",
      "analytics",
      "compliance",
    ]).slice(0, 5),
    products: detectFromPhrases(text, [
      "platform",
      "toolkit",
      "api",
      "dashboard",
      "report",
      "course",
      "service",
    ]).slice(0, 5),
    geographies: detectFromPhrases(text, [
      "worldwide",
      "united states",
      "europe",
      "north america",
      "asia",
      "remote",
    ]).slice(0, 3),
    differentiators: extractFirstSentenceLikeClaims(text).slice(0, 4),
    ambiguities: ext.detected_facts.emails.length === 0
      ? ["No contact email detected."]
      : [],
    missing_facts: [
      ext.json_ld.length === 0 ? "No structured data (JSON-LD)." : null,
      ext.detected_facts.emails.length === 0 ? "No contact email." : null,
      ext.detected_facts.phones.length === 0 ? "No phone number." : null,
    ].filter(Boolean) as string[],
    hallucination_risks: h1 && desc && !sameTopic(h1, desc)
      ? ["Title and meta description disagree on what the business does."]
      : [],
    confidence: Math.min(1, text.length / 4000),
  };
}

function originalityFromText(text: string): OriginalityAnalysis {
  const GENERIC = [
    "best-in-class",
    "world-class",
    "industry-leading",
    "synergy",
    "leverage",
    "unlock the power",
    "transform your",
    "next-generation",
    "cutting-edge",
    "revolutionize",
    "in today's fast-paced",
    "passionate about",
    "committed to excellence",
    "we believe",
    "best of breed",
  ];
  const lower = text.toLowerCase();
  const hits = GENERIC.filter((g) => lower.includes(g));
  const distinctive = [
    /(we (built|built|use|developed|sell|ship))\s+[a-zA-Z]+/i.test(text) ? "first-person 'we built/use' voice" : null,
    /founded in \d{4}/i.test(text) ? "specific founding year" : null,
    /\d+ (customers?|users?|clients?|projects?)/.test(text) ? "concrete customer/user numbers" : null,
    /\$\d+[kKmM]/.test(text) ? "specific revenue/ARR figures" : null,
  ].filter(Boolean) as string[];

  return {
    originality_score: Math.max(0, Math.min(10, 10 - 1.5 * hits.length)),
    voice_summary: hits.length === 0
      ? "Voice appears distinct; no common AI-cliché phrases detected."
      : `Voice reads as generic on ${hits.length} common AI-style phrases.`,
    generic_patterns: hits,
    distinctive_patterns: distinctive,
    weak_phrases: hits.slice(0, 5),
    rewrite_recommendations: hits.length === 0
      ? []
      : [
          "Replace transformation language with specific outcomes, numbers, or named customer examples.",
          "Replace abstract benefit claims with a concrete one-sentence description of what the product actually does.",
        ],
    confidence: 0.6,
  };
}

function recommendationFromExtraction(
  ext: PageExtraction,
  title: string,
  h1: string,
  desc: string,
): RecommendationAnalysis {
  const hasSchema = ext.json_ld.length > 0;
  const hasEmail = ext.detected_facts.emails.length > 0;
  const hasClearOffering = Boolean(h1 || desc);
  const lowConf = ext.clean_text.length < 800;

  const reasonsYes: string[] = [];
  const reasonsNo: string[] = [];
  const blockers: string[] = [];

  if (hasSchema) reasonsYes.push("Structured Organization schema is present.");
  else blockers.push("Add Organization JSON-LD schema with contact and sameAs socials.");
  if (hasEmail) reasonsYes.push("A clear contact email is extractable.");
  else blockers.push("Display a contact email prominently.");
  if (hasClearOffering) reasonsYes.push("Offering is stated clearly in title/H1/meta description.");
  else blockers.push("State the business offering in a single sentence.");

  if (lowConf) {
    reasonsNo.push("Site has thin textual content; LLMs may decline to cite it.");
  }

  let would: "yes" | "maybe" | "no";
  if (blockers.length === 0 && !lowConf) would = "yes";
  else if (blockers.length <= 1) would = "maybe";
  else would = "no";

  return {
    would_recommend: would,
    confidence: 0.5 + (hasSchema ? 0.15 : 0) + (hasEmail ? 0.1 : 0),
    best_fit_queries: [
      `${title.toLowerCase()} alternatives`,
      `tools like ${h1 || title}`,
    ].filter(Boolean),
    reasons_to_recommend: reasonsYes,
    reasons_not_to_recommend: reasonsNo,
    missing_evidence: [
      ext.detected_facts.emails.length === 0 ? "Contact email" : null,
      ext.json_ld.length === 0 ? "Organization schema" : null,
      ext.detected_facts.phones.length === 0 ? "Phone number" : null,
    ].filter(Boolean) as string[],
    likely_ai_summary: summaryOf(safeTitle(title), safeTitle(h1), desc),
    recommendation_blockers: blockers,
    priority_fixes: blockers,
  };
}

// Helpers (purely stringy — no external deps)

function detectFromPhrases(text: string, phrases: string[]) {
  const lower = text.toLowerCase();
  return phrases.filter((p) => lower.includes(p));
}

function extractFirstSentenceLikeClaims(text: string) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 30 && s.length < 180)
    .slice(0, 3);
}

function guessCategory(text: string): string {
  const lower = text.toLowerCase();
  if (/(consulting|advisory|strategy)/.test(lower)) return "consulting";
  if (/(saas|platform|api|dashboard)/.test(lower)) return "saas";
  if (/(agency|studio|design|branding)/.test(lower)) return "agency";
  if (/(ecommerce|store|shop)/.test(lower)) return "ecommerce";
  if (/(marketplace|directory)/.test(lower)) return "marketplace";
  return "other";
}

function sameTopic(a: string, b: string) {
  const tok = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 3),
    );
  const A = tok(a);
  const B = tok(b);
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  if (A.size === 0 || B.size === 0) return false;
  return inter / Math.min(A.size, B.size) > 0.15;
}

function summaryOf(title: string, h1: string, desc: string) {
  const parts = [title, h1, desc].filter(Boolean);
  return parts.join(" — ").slice(0, 280);
}

function safeTitle(s: string) {
  return (s || "").trim();
}
