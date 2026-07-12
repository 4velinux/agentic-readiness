// Shared prompt construction + strict JSON parsing for the real LLM providers.
// Both OpenAI and Anthropic send the same instruction and page context, and
// parse the reply through the same zod schema so a malformed response falls
// back to the mock cleanly. The prompts mirror the intent of the markdown in
// the repo-root /prompts directory (business, originality, recommendation),
// merged into one call to keep latency and cost low (~one request per scan).

import { z } from "zod";
import type { AIAnalysis } from "./types";
import type { PageExtraction } from "../crawl/extract";

export const SYSTEM_PROMPT = `You are an analyst that audits whether a website is
ready to be found, understood, trusted, and recommended by AI agents and LLMs.
You will be given structured data extracted from a company's homepage. Respond
with ONLY a single JSON object — no prose, no markdown fences — matching exactly
this TypeScript shape:

{
  "business": {
    "business_summary": string,          // one plain sentence, <= 300 chars
    "category": string,                  // e.g. "saas", "agency", "ecommerce"
    "target_customers": string[],
    "services": string[],
    "products": string[],
    "geographies": string[],
    "differentiators": string[],
    "ambiguities": string[],             // what is unclear about the business
    "missing_facts": string[],           // facts an LLM would need but can't find
    "hallucination_risks": string[],     // where an LLM might guess wrong
    "confidence": number                 // 0..1
  },
  "originality": {
    "originality_score": number,         // 0..10, higher = more distinctive
    "voice_summary": string,
    "generic_patterns": string[],        // AI-cliche phrases found
    "distinctive_patterns": string[],
    "weak_phrases": string[],
    "rewrite_recommendations": string[],
    "confidence": number                 // 0..1
  },
  "recommendation": {
    "would_recommend": "yes" | "maybe" | "no",
    "confidence": number,                // 0..1
    "best_fit_queries": string[],        // queries this site should win
    "reasons_to_recommend": string[],
    "reasons_not_to_recommend": string[],
    "missing_evidence": string[],
    "likely_ai_summary": string,         // how an LLM would describe this site
    "recommendation_blockers": string[],
    "priority_fixes": string[]           // ordered, highest-impact first
  }
}

Be concrete and specific to the provided content. Never invent facts that are
not supported by the extracted data. Keep every array to at most 6 items.`;

// Compact, token-bounded rendering of the extraction for the user turn.
export function buildUserContent(ext: PageExtraction): string {
  const facts = ext.detected_facts;
  return JSON.stringify(
    {
      url: ext.url,
      title: ext.metadata.title,
      description: ext.metadata.description,
      noindex: ext.metadata.noindex,
      h1: ext.headings.h1.slice(0, 10),
      h2: ext.headings.h2.slice(0, 15),
      json_ld_count: ext.json_ld.length,
      detected_emails: facts.emails.slice(0, 5),
      detected_phones: facts.phones.slice(0, 5),
      detected_socials: facts.socials.slice(0, 8),
      clean_text: ext.clean_text.slice(0, 6000),
    },
    null,
    0,
  );
}

const businessSchema = z.object({
  business_summary: z.string(),
  category: z.string(),
  target_customers: z.array(z.string()),
  services: z.array(z.string()),
  products: z.array(z.string()),
  geographies: z.array(z.string()),
  differentiators: z.array(z.string()),
  ambiguities: z.array(z.string()),
  missing_facts: z.array(z.string()),
  hallucination_risks: z.array(z.string()),
  confidence: z.number(),
});

const originalitySchema = z.object({
  originality_score: z.number(),
  voice_summary: z.string(),
  generic_patterns: z.array(z.string()),
  distinctive_patterns: z.array(z.string()),
  weak_phrases: z.array(z.string()),
  rewrite_recommendations: z.array(z.string()),
  confidence: z.number(),
});

const recommendationSchema = z.object({
  would_recommend: z.enum(["yes", "maybe", "no"]),
  confidence: z.number(),
  best_fit_queries: z.array(z.string()),
  reasons_to_recommend: z.array(z.string()),
  reasons_not_to_recommend: z.array(z.string()),
  missing_evidence: z.array(z.string()),
  likely_ai_summary: z.string(),
  recommendation_blockers: z.array(z.string()),
  priority_fixes: z.array(z.string()),
});

const analysisSchema = z.object({
  business: businessSchema,
  originality: originalitySchema,
  recommendation: recommendationSchema,
});

// Strip a leading ```json fence if the model added one, then parse + validate.
// Throws on any mismatch so the caller can fall back to the mock provider.
export function parseAnalysis(raw: string): AIAnalysis {
  let text = raw.trim();
  if (text.startsWith("```")) {
    text = text.replace(/^```[a-zA-Z]*\n?/, "").replace(/```$/, "").trim();
  }
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace > 0 || lastBrace < text.length - 1) {
    text = text.slice(firstBrace, lastBrace + 1);
  }
  const json = JSON.parse(text);
  return analysisSchema.parse(json);
}
