// Smoke test — runs the full pipeline against a real URL and prints the
// resulting overall score + worst category + top finding. Useful as a
// pre-deploy check that the crawler, extractor, scorer, and AI mock all
// hang together.
//
// Usage:  npm run smoke -- https://example.com

import { normalizeUrl } from "../src/lib/normalize";
import { crawl } from "../src/lib/crawl/pipeline";
import { score } from "../src/lib/scoring/score";
import { getProvider } from "../src/lib/ai";

async function main() {
  const raw = process.argv[2];
  if (!raw) {
    console.error("Usage: tsx scripts/smoke.ts <url>");
    process.exit(1);
  }
  const norm = normalizeUrl(raw);
  if (!norm.ok) {
    console.error("invalid url:", norm.reason);
    process.exit(1);
  }

  console.log("Crawling", norm.normalized);
  const crawlResult = await crawl(norm.normalized);
  console.log("  status:", crawlResult.statusCode);
  console.log("  redirected:", crawlResult.metadata.redirected);
  console.log(
    "  visible text:",
    crawlResult.extraction.clean_text.length,
    "chars",
  );

  console.log("Scoring…");
  const report = score(crawlResult);
  console.log("  overall:", report.overallScore, "/100");
  console.log("  categories:");
  for (const c of report.categories) {
    const pct = Math.round((c.score / c.maxScore) * 100);
    console.log(
      `    ${pct.toString().padStart(3)}%  ${c.score.toFixed(1)}/${c.maxScore}  ${c.category}`,
    );
  }
  console.log("  findings:", report.findings.length);
  for (const f of report.findings.slice(0, 5)) {
    console.log(`    [${f.severity}] ${f.title}`);
  }

  console.log("Running AI analysis (mock by default)…");
  const ai = await getProvider().analyze(crawlResult.extraction);
  console.log("  business_summary:", ai.business.business_summary.slice(0, 120));
  console.log(
    "  would_recommend:",
    ai.recommendation.would_recommend,
    `(${(ai.recommendation.confidence * 100).toFixed(0)}%)`,
  );
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
