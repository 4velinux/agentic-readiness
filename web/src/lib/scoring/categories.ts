// Single source of truth for the scoring model.
// Weights reflect INTERVIEW-SYNTHESIS.md A7 decision.

export type CategoryId =
  | "discoverability"
  | "agent_access"
  | "extract_readiness"
  | "structured_facts"
  | "llm_understanding"
  | "originality_voice"
  | "trust_evidence"
  | "recommendation_readiness";

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  weight: number;
  shortDescription: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: "discoverability",
    label: "Search Discoverability",
    weight: 10,
    shortDescription:
      "Can AI search tools discover this site for relevant queries?",
  },
  {
    id: "agent_access",
    label: "Agent Access",
    weight: 7,
    shortDescription:
      "Can bots, crawlers, and agentic tools actually reach this site?",
  },
  {
    id: "extract_readiness",
    label: "Web Extract Readiness",
    weight: 13,
    shortDescription:
      "Can extraction tools pull useful, structured content from the site?",
  },
  {
    id: "structured_facts",
    label: "Structured Fact Capture",
    weight: 18,
    shortDescription:
      "Can the site be converted into clean, citable JSON facts?",
  },
  {
    id: "llm_understanding",
    label: "LLM Understanding",
    weight: 15,
    shortDescription:
      "Can an LLM accurately explain what this business does and for whom?",
  },
  {
    id: "originality_voice",
    label: "Originality & Voice",
    weight: 10,
    shortDescription:
      "Does the site have a distinctive voice or generic AI-style copy?",
  },
  {
    id: "trust_evidence",
    label: "Trust & Evidence",
    weight: 17,
    shortDescription:
      "Does the site provide proof an LLM needs to cite it with confidence?",
  },
  {
    id: "recommendation_readiness",
    label: "Recommendation Readiness",
    weight: 10,
    shortDescription:
      "Would an AI assistant confidently recommend this business for a fit query?",
  },
];

// Programmatic guarantee.
const sum = CATEGORIES.reduce((s, c) => s + c.weight, 0);
if (sum !== 100) {
  throw new Error(
    `Scoring category weights must sum to 100, got ${sum}. ` +
      `Adjust categories in src/lib/scoring/categories.ts.`,
  );
}

export const CATEGORY_BY_ID: Record<CategoryId, CategoryMeta> =
  Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
    CategoryId,
    CategoryMeta
  >;

export type FindingSeverity = "info" | "low" | "medium" | "high" | "critical";

export interface Finding {
  id: string;
  category: CategoryId;
  severity: FindingSeverity;
  title: string;
  detail: string;
  recommendation: string;
}

export interface CategoryScore {
  category: CategoryId;
  score: number;
  maxScore: number;
  confidence: number;
  explanation: string;
  positiveSignals: string[];
  negativeSignals: string[];
  recommendations: string[];
}

export interface ScoreReport {
  overallScore: number;
  categories: CategoryScore[];
  findings: Finding[];
  executiveSummary: string;
}
