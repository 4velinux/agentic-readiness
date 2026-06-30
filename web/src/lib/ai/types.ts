// Types shared by all LLM providers and the prompts they execute.

import type { PageExtraction } from "../crawl/extract";

export interface BusinessAnalysis {
  business_summary: string;
  category: string;
  target_customers: string[];
  services: string[];
  products: string[];
  geographies: string[];
  differentiators: string[];
  ambiguities: string[];
  missing_facts: string[];
  hallucination_risks: string[];
  confidence: number;
}

export interface OriginalityAnalysis {
  originality_score: number; // 0..10
  voice_summary: string;
  generic_patterns: string[];
  distinctive_patterns: string[];
  weak_phrases: string[];
  rewrite_recommendations: string[];
  confidence: number;
}

export interface RecommendationAnalysis {
  would_recommend: "yes" | "maybe" | "no";
  confidence: number; // 0..1
  best_fit_queries: string[];
  reasons_to_recommend: string[];
  reasons_not_to_recommend: string[];
  missing_evidence: string[];
  likely_ai_summary: string;
  recommendation_blockers: string[];
  priority_fixes: string[];
}

export interface AIAnalysis {
  business: BusinessAnalysis;
  originality: OriginalityAnalysis;
  recommendation: RecommendationAnalysis;
}

export interface LLMProvider {
  name: "mock" | "openai" | "anthropic";
  analyze(extraction: PageExtraction): Promise<AIAnalysis>;
}
