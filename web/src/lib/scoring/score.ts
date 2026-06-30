// Deterministic scoring engine. Pure function over a CrawlResult.
// Every score comes with positive/negative signals and recommendations.
// No network, no LLM, fully testable with fixtures.

import type { CrawlResult } from "../crawl/pipeline";
import {
  CATEGORIES,
  CATEGORY_BY_ID,
  type CategoryId,
  type CategoryScore,
  type Finding,
  type FindingSeverity,
  type ScoreReport,
} from "./categories";

const ALL_CATEGORIES = new Set<CategoryId>(
  CATEGORIES.map((c) => c.id),
);

// Confidence penalty flags — lower confidence as we lose data.
const LOW_TEXT_HIT = 0.10; // cheap heuristic-driven fact detection
const NO_ROBOTS_HIT = 0.10;
const NO_SITEMAP_HIT = 0.05;

export function score(crawl: CrawlResult): ScoreReport {
  const findings: Finding[] = [];
  const positive: Record<CategoryId, string[]> = emptyStrings();
  const negative: Record<CategoryId, string[]> = emptyStrings();
  const recommendations: Record<CategoryId, string[]> = emptyStrings();

  const ext = crawl.extraction;
  const meta = crawl.metadata;
  const text = (ext.clean_text || "").toLowerCase();

  let confidenceFloor = 0.9;

  if (meta.lowTextConfidence) {
    confidenceFloor -= LOW_TEXT_HIT;
    push(negative, "extract_readiness", "Visible text under 500 chars.");
    push(
      recommendations,
      "extract_readiness",
      "Add real server-rendered content above the fold; lazy JS renders are invisible to extractors.",
    );
    pushFinding(findings, {
      category: "extract_readiness",
      severity: "high",
      title: "Very little visible text on the homepage",
      detail:
        "We extracted fewer than 500 characters of visible text. Extraction tools, search bots, and LLM agents all see essentially nothing.",
      recommendation:
        "Move primary marketing copy into server-rendered HTML, or add a no-JS fallback above the fold.",
    });
  }

  if (!meta.robots.ok) {
    confidenceFloor -= NO_ROBOTS_HIT;
    push(negative, "agent_access", "robots.txt missing or unreachable.");
    push(
      recommendations,
      "agent_access",
      "Publish a robots.txt even an empty one signals good faith to crawlers.",
    );
    pushFinding(findings, {
      category: "agent_access",
      severity: "medium",
      title: "robots.txt not reachable",
      detail:
        "Bots and agents may assume the site forbids crawling when robots.txt returns 404.",
      recommendation: "Publish a robots.txt (even with empty rules).",
    });
  }

  if (!meta.sitemap.ok) {
    confidenceFloor -= NO_SITEMAP_HIT;
    push(negative, "discoverability", "sitemap.xml missing or unreachable.");
    push(
      recommendations,
      "discoverability",
      "Publish a sitemap.xml with at least your top landing pages.",
    );
  }

  // 1. Search Discoverability
  if (ext.metadata.title) {
    push(positive, "discoverability", `Title: "${short(ext.metadata.title)}"`);
  } else {
    push(negative, "discoverability", "Missing <title>.");
    push(
      recommendations,
      "discoverability",
      "Add a clear <title> describing the business in 50–60 characters.",
    );
  }
  if (ext.metadata.description) {
    push(
      positive,
      "discoverability",
      `Meta description present (${ext.metadata.description.length} chars).`,
    );
  } else {
    push(negative, "discoverability", "Missing meta description.");
    push(
      recommendations,
      "discoverability",
      "Write a meta description: 120–155 characters, ends with a verb, mentions the offer.",
    );
  }
  if (meta.sitemap.ok) {
    push(positive, "discoverability", "sitemap.xml reachable.");
  }
  if (ext.metadata.noindex) {
    push(
      negative,
      "discoverability",
      "Homepage has a noindex meta robots directive.",
    );
    push(
      recommendations,
      "discoverability",
      "Remove noindex from your homepage unless this is intentional and you understand what it costs.",
    );
    pushFinding(findings, {
      category: "discoverability",
      severity: "high",
      title: "Homepage is set to noindex",
      detail:
        "The homepage meta robots tag or X-Robots-Tag header forbids indexing. AI search tools will skip this site.",
      recommendation:
        "Remove the noindex directive from the homepage. If it's deliberate (e.g. a staging page), exclude that page from the audit URL.",
    });
  }

  // 2. Agent Access
  if (crawl.statusCode >= 200 && crawl.statusCode < 300) {
    push(positive, "agent_access", `Homepage returns HTTP ${crawl.statusCode}.`);
  } else {
    push(negative, "agent_access", `Homepage returns HTTP ${crawl.statusCode}.`);
    push(
      recommendations,
      "agent_access",
      "Make sure the homepage returns a stable 200, ideally with a 308 redirect from non-www / non-https variants.",
    );
    pushFinding(findings, {
      category: "agent_access",
      severity: "critical",
      title: `Homepage returns HTTP ${crawl.statusCode}`,
      detail:
        "Bots and crawlers cannot reach the site at the audited URL.",
      recommendation:
        "Confirm the URL is correct, the host is live, and any CDN or origin protection lets through legitimate bots.",
    });
  }
  if (ext.metadata.canonical) {
    push(positive, "agent_access", `Canonical URL set: ${ext.metadata.canonical}`);
  } else {
    push(negative, "agent_access", "No canonical URL on the homepage.");
    push(
      recommendations,
      "agent_access",
      "Set <link rel='canonical'> on every important page to a stable, https URL.",
    );
  }
  if (!meta.redirected) {
    push(positive, "agent_access", "No unexpected redirect on the audited URL.");
  }

  // 3. Web Extract Readiness
  if (ext.headings.h1.length > 0) {
    push(positive, "extract_readiness", `H1: "${short(ext.headings.h1[0])}"`);
  } else if (ext.metadata.title) {
    push(
      negative,
      "extract_readiness",
      "No H1 — title carries the headline alone.",
    );
    push(
      recommendations,
      "extract_readiness",
      "Wrap your primary headline in an <h1> tag.",
    );
  }
  if (ext.headings.h1.length > 1) {
    push(
      negative,
      "extract_readiness",
      `${ext.headings.h1.length} H1s — should be exactly one.`,
    );
  }
  if (ext.headings.h2.length >= 3) {
    push(
      positive,
      "extract_readiness",
      `${ext.headings.h2.length} H2s — strong top-level structure.`,
    );
  } else if (ext.headings.h2.length === 0) {
    push(negative, "extract_readiness", "No H2s — page lacks top-level structure.");
    push(
      recommendations,
      "extract_readiness",
      "Add 2–5 H2s that describe your main sections (Services, About, Pricing…).",
    );
  }
  if (text.length >= 1500) {
    push(
      positive,
      "extract_readiness",
      `${text.length} chars of visible text — readable by extractors.`,
    );
  } else if (text.length >= 500) {
    push(
      negative,
      "extract_readiness",
      "Visible text is thin (under 1500 chars).",
    );
    push(
      recommendations,
      "extract_readiness",
      "Add a 200–400 word intro paragraph and longer service descriptions so extractors have substance.",
    );
  }

  // 4. Structured Fact Capture (heavy weight)
  const jsonLdCount = ext.json_ld.length;
  if (jsonLdCount > 0) {
    push(
      positive,
      "structured_facts",
      `${jsonLdCount} JSON-LD block${jsonLdCount > 1 ? "s" : ""} found.`,
    );
  } else {
    push(negative, "structured_facts", "No JSON-LD schema.org markup found.");
    push(
      recommendations,
      "structured_facts",
      "Add JSON-LD Organization schema (and FAQPage / Product / Service where relevant). This is the single highest-leverage fix for AI citation.",
    );
    pushFinding(findings, {
      category: "structured_facts",
      severity: "high",
      title: "No structured data (JSON-LD) on the homepage",
      detail:
        "Without Organization schema, AI assistants must guess your company name, logo, contacts, and social profiles from scattered copy.",
      recommendation:
        "Add a single JSON-LD block with @type Organization: name, url, logo, sameAs (social URLs), contactPoint. Validate at schema.org.",
    });
  }
  if (ext.detected_facts.emails.length > 0) {
    push(
      positive,
      "structured_facts",
      `Email contact extractable (${ext.detected_facts.emails.length}).`,
    );
  } else {
    push(negative, "structured_facts", "No contact email detectable.");
    push(
      recommendations,
      "structured_facts",
      "Add a clearly displayed contact email; mark it up via schema.org ContactPoint.",
    );
  }
  if (ext.detected_facts.socials.length > 0) {
    push(
      positive,
      "structured_facts",
      `Social profiles linkable: ${[...new Set(ext.detected_facts.socials.map((s) => s.platform))].join(", ")}.`,
    );
  }

  // 5. LLM Understanding — proxied via structural clarity for now.
  if (ext.metadata.description && ext.headings.h1[0]) {
    const agreement = stringsAgree(
      ext.metadata.description,
      ext.headings.h1[0],
    );
    if (agreement) {
      push(
        positive,
        "llm_understanding",
        "Title, description, and H1 agree on what the business does.",
      );
    } else {
      push(
        negative,
        "llm_understanding",
        "Title / description / H1 disagree on what the business does.",
      );
      push(
        recommendations,
        "llm_understanding",
        "Make title, meta description, and H1 all describe the same offer in the same words.",
      );
    }
  }

  // 6. Originality & Voice — crude heuristics until LLM provider wired.
  const GENERIC_PHRASES = [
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
    "empower",
    "in today's fast-paced",
    "passionate about",
    "we believe",
    "committed to excellence",
  ];
  const genericHits = GENERIC_PHRASES.filter((p) => text.includes(p));
  if (genericHits.length === 0) {
    push(positive, "originality_voice", "No common AI-cliché phrases detected.");
  } else {
    push(
      negative,
      "originality_voice",
      `Detected ${genericHits.length} generic AI-style phrases: ${genericHits.slice(0, 4).map((g) => `"${g}"`).join(", ")}.`,
    );
    push(
      recommendations,
      "originality_voice",
      "Replace generic transformation language with concrete claims: numbers, named customers, named methodologies.",
    );
    pushFinding(findings, {
      category: "originality_voice",
      severity: "low",
      title: "Generic AI-style copy",
      detail: `Phrases like ${genericHits.slice(0, 3).map((g) => `"${g}"`).join(", ")} read as generated content.`,
      recommendation:
        "Rewrite with specific claims, named customers, and concrete numbers.",
    });
  }

  // 7. Trust & Evidence (high weight)
  // Look for evidence across six buckets LLMs weigh when deciding to cite.
  const trustSignals = {
    testimonials: /(testimonial|client says|customer story|review[s]?)/.test(text),
    case_studies: /(case stud(y|ies)|success stor)/.test(text),
    logos: /(clients?|trusted by|featured in|customers include)/i.test(text),
    press: /(press|featured in|as seen in|forbes|techcrunch|bloomberg)/i.test(text),
    policies: /(privacy policy|terms of service|terms of use|refund policy)/i.test(text),
    about_team: /(our team|about us|meet the team|founder|leadership)/i.test(text),
  };
  const trustPositives = Object.entries(trustSignals).filter(([, v]) => v);
  const trustNegatives = Object.entries(trustSignals).filter(([, v]) => !v);
  if (trustPositives.length >= 4) {
    push(
      positive,
      "trust_evidence",
      `Strong trust signals: ${trustPositives.length}/6 categories present.`,
    );
  } else if (trustPositives.length === 0) {
    push(negative, "trust_evidence", "No trust signals detected.");
    push(
      recommendations,
      "trust_evidence",
      "Add at minimum: client logos, 1–2 testimonials with names, and links to a privacy policy + terms.",
    );
    pushFinding(findings, {
      category: "trust_evidence",
      severity: "high",
      title: "No trust signals detected on the homepage",
      detail:
        "LLM assistants weigh proof heavily. The homepage shows none of: testimonials, case studies, client logos, press mentions, founder/team page, or policies.",
      recommendation:
        "Add a 'Trusted by' row of customer logos, two short testimonials with names and titles, and link your privacy + terms policies.",
    });
  } else {
    push(
      negative,
      "trust_evidence",
      `Only ${trustPositives.length}/6 trust signal categories present (missing: ${trustNegatives
        .map(([k]) => k.replace(/_/g, " "))
        .join(", ")}).`,
    );
    push(
      recommendations,
      "trust_evidence",
      `Add the missing categories: ${trustNegatives.map(([k]) => k.replace(/_/g, " ")).join(", ")}.`,
    );
  }

  // 8. Recommendation Readiness — synthesis.
  // Crude: if we have schema AND trust AND extractable text, recommendation will pass.
  const structuredGood = jsonLdCount > 0 && ext.detected_facts.emails.length > 0;
  if (structuredGood && trustPositives.length >= 3) {
    push(
      positive,
      "recommendation_readiness",
      "Sufficient structure + evidence for a confident AI recommendation.",
    );
  } else {
    push(
      negative,
      "recommendation_readiness",
      "An AI assistant would likely answer with caveats or skip this site entirely.",
    );
    push(
      recommendations,
      "recommendation_readiness",
      "Combine JSON-LD + customer logos + clear value-prop to become 'citation-ready'.",
    );
  }

  // Convert positive/negative arrays to category scores per defined weights.
  const categories: CategoryScore[] = CATEGORIES.map((cat) => {
    const pos = positive[cat.id].length;
    const neg = negative[cat.id].length;
    const weight = cat.weight;
    // Score mapping:
    //   start at 50% of weight
    //   each positive +5% of weight, each negative -5% of weight
    //   clamp to [0, weight]
    // Round to nearest 0.1 so reports look tidy.
    const ratio = 0.5 + 0.05 * pos - 0.05 * neg;
    const raw = weight * ratio;
    const score = clamp(Math.round(raw * 10) / 10, 0, weight);
    const totalSignals = pos + neg;
    const confidence = clamp(
      confidenceFloor - (totalSignals === 0 ? 0.2 : 0.05 * Math.max(0, 2 - Math.min(totalSignals, 2))),
      0,
      1,
    );
    return {
      category: cat.id,
      score,
      maxScore: weight,
      confidence,
      explanation: buildExplanation(cat.label, pos, neg),
      positiveSignals: positive[cat.id],
      negativeSignals: negative[cat.id],
      recommendations: dedupe(recommendations[cat.id]),
    };
  });

  const overallScore = Math.round(
    categories.reduce((s, c) => s + c.score, 0),
  );

  return {
    overallScore,
    categories,
    findings: dedupeFindings(findings),
    executiveSummary: buildSummary(overallScore, categories, crawl),
  };
}

// Helpers

function emptyStrings(): Record<CategoryId, string[]> {
  const r: Partial<Record<CategoryId, string[]>> = {};
  for (const c of CATEGORIES) r[c.id] = [];
  return r as Record<CategoryId, string[]>;
}

function push<K extends CategoryId>(
  obj: Record<K, string[]>,
  k: K,
  v: string,
) {
  obj[k].push(v);
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function short(s: string, n = 80) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

function stringsAgree(a: string, b: string) {
  const tok = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 3),
    );
  const A = tok(a);
  const B = tok(b);
  let intersect = 0;
  for (const w of A) if (B.has(w)) intersect++;
  if (A.size === 0 || B.size === 0) return false;
  return intersect / Math.min(A.size, B.size) > 0.2;
}

function dedupe(arr: string[]) {
  return Array.from(new Set(arr));
}

function buildExplanation(label: string, pos: number, neg: number) {
  if (pos === 0 && neg === 0) return `No ${label.toLowerCase()} signals detected.`;
  const tone = pos > neg ? "positive" : pos === neg ? "neutral" : "negative";
  return `${pos} positive and ${neg} negative ${label.toLowerCase()} signals — overall ${tone}.`;
}

interface PushFinding {
  category: CategoryId;
  severity: FindingSeverity;
  title: string;
  detail: string;
  recommendation: string;
}
function pushFinding(target: Finding[], f: PushFinding) {
  const key = `${f.category}:${f.title}`;
  // De-dupe *within this call* only — module-level state would carry across
  // test runs in vitest and silently drop legitimate duplicates.
  if (target.some((x) => x.id === key)) return;
  target.push({
    id: key,
    category: f.category,
    severity: f.severity,
    title: f.title,
    detail: f.detail,
    recommendation: f.recommendation,
  });
}

function dedupeFindings(fs: Finding[]) {
  return fs.sort((a, b) => severityOrder(b.severity) - severityOrder(a.severity));
}

function severityOrder(s: FindingSeverity): number {
  return { info: 0, low: 1, medium: 2, high: 3, critical: 4 }[s];
}

function buildSummary(
  overall: number,
  cats: CategoryScore[],
  crawl: CrawlResult,
): string {
  let band: string;
  if (overall >= 80) band = "well prepared";
  else if (overall >= 60) band = "mostly prepared";
  else if (overall >= 40) band = "partially prepared";
  else band = "not yet prepared";

  const strongest = cats.reduce((a, b) => (b.score > a.score ? b : a));
  const weakest = cats.reduce((a, b) => (b.score < a.score ? b : a));
  const wLabel = CATEGORY_BY_ID[weakest.category].label;
  const sLabel = CATEGORY_BY_ID[strongest.category].label;

  return `${crawl.extraction.metadata.title ?? "This site"} is ${band} for AI and LLM agents to find, understand, and recommend. Strongest area: ${sLabel}. Most room to improve: ${wLabel}.`;
}
