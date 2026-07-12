// Scan orchestrator. Walks the lifecycle:
//   created → crawling → extracted → scoring → analyzing → report_ready (or failed)
//
// Idempotent. Safe to re-run.

import { prisma } from "../lib/db";
import { crawl } from "../lib/crawl/pipeline";
import { score } from "../lib/scoring/score";
import { getProvider } from "../lib/ai";
import { normalizeUrl } from "../lib/normalize";
import type { PageExtraction } from "../lib/crawl/extract";

export async function runScan(scanId: string): Promise<void> {
  const scan = await prisma.scan.findUnique({ where: { id: scanId } });
  if (!scan) throw new Error(`scan ${scanId} not found`);

  try {
    // 1. crawling
    await prisma.scan.update({
      where: { id: scanId },
      data: { status: "crawling" },
    });

    const norm = normalizeUrl(scan.url);
    if (!norm.ok) {
      throw new Error(`invalid_url: ${norm.reason}`);
    }
    const crawlResult = await crawl(norm.normalized);

    // 2. extracted
    const ext = crawlResult.extraction;
    await persistPage(scanId, crawlResult.finalUrl, crawlResult.statusCode, ext);
    await prisma.scan.update({
      where: { id: scanId },
      data: { status: "extracted" },
    });

    // 3. scoring
    const scored = score(crawlResult);
    await persistScores(scanId, scored);
    await persistFindings(scanId, scored.findings);
    await prisma.scan.update({
      where: { id: scanId },
      data: { status: "scoring" },
    });

    // 4. analyzing
    await prisma.scan.update({
      where: { id: scanId },
      data: { status: "analyzing" },
    });
    const provider = getProvider();
    const ai = await provider.analyze(ext);

    // 5. report_ready — even on mock or zero-llm we assemble a full report.
    await prisma.report.upsert({
      where: { scanId },
      create: {
        scanId,
        overallScore: scored.overallScore,
        executiveSummary: scored.executiveSummary,
        structuredFacts: JSON.stringify({
          title: ext.metadata.title,
          description: ext.metadata.description,
          canonical: ext.metadata.canonical,
          json_ld_count: ext.json_ld.length,
          detected_facts: ext.detected_facts,
          h1: ext.headings.h1,
        }),
        llmUnderstanding: JSON.stringify(ai.business),
        recommendationReadiness: JSON.stringify(ai.recommendation),
        roadmap: JSON.stringify(ai.recommendation.priority_fixes),
      },
      update: {
        overallScore: scored.overallScore,
        executiveSummary: scored.executiveSummary,
        structuredFacts: JSON.stringify({
          title: ext.metadata.title,
          description: ext.metadata.description,
          canonical: ext.metadata.canonical,
          json_ld_count: ext.json_ld.length,
          detected_facts: ext.detected_facts,
          h1: ext.headings.h1,
        }),
        llmUnderstanding: JSON.stringify(ai.business),
        recommendationReadiness: JSON.stringify(ai.recommendation),
        roadmap: JSON.stringify(ai.recommendation.priority_fixes),
      },
    });

    await prisma.scan.update({
      where: { id: scanId },
      data: { status: "report_ready", errorMsg: null },
    });
  } catch (err) {
    // Keep only the first line, capped short: a hostile target's response body
    // can surface in a fetch error, and errorMsg is echoed to the client.
    const msg = (err as Error)?.message ?? String(err);
    const safeMsg = msg.split("\n")[0].slice(0, 200);
    await prisma.scan.update({
      where: { id: scanId },
      data: { status: "failed", errorMsg: safeMsg },
    });
    throw err;
  }
}

async function persistPage(
  scanId: string,
  url: string,
  statusCode: number,
  ext: PageExtraction,
) {
  await prisma.page.create({
    data: {
      scanId,
      url,
      statusCode,
      metadataTitle: ext.metadata.title,
      metadataDescription: ext.metadata.description,
      metadataCanonical: ext.metadata.canonical,
      noindex: ext.metadata.noindex,
      headingsH1: JSON.stringify(ext.headings.h1),
      headingsH2: JSON.stringify(ext.headings.h2),
      headingsH3: JSON.stringify(ext.headings.h3),
      links: JSON.stringify(ext.links),
      jsonLd: JSON.stringify(ext.json_ld),
      cleanText: ext.clean_text,
      detectedFacts: JSON.stringify(ext.detected_facts),
    },
  });
}

async function persistScores(
  scanId: string,
  scored: ReturnType<typeof score>,
) {
  await prisma.$transaction(
    scored.categories.map((c) =>
      prisma.score.upsert({
        where: { scanId_category: { scanId, category: c.category } },
        create: {
          scanId,
          category: c.category,
          score: c.score,
          maxScore: c.maxScore,
          confidence: c.confidence,
          explanation: c.explanation,
          positiveSignals: JSON.stringify(c.positiveSignals),
          negativeSignals: JSON.stringify(c.negativeSignals),
          recommendations: JSON.stringify(c.recommendations),
        },
        update: {
          score: c.score,
          maxScore: c.maxScore,
          confidence: c.confidence,
          explanation: c.explanation,
          positiveSignals: JSON.stringify(c.positiveSignals),
          negativeSignals: JSON.stringify(c.negativeSignals),
          recommendations: JSON.stringify(c.recommendations),
        },
      }),
    ),
  );
}

async function persistFindings(
  scanId: string,
  findings: ReturnType<typeof score>["findings"],
) {
  // Wipe previous (idempotent re-runs).
  await prisma.finding.deleteMany({ where: { scanId } });
  if (findings.length === 0) return;
  await prisma.finding.createMany({
    data: findings.map((f) => ({
      scanId,
      severity: f.severity,
      category: f.category,
      title: f.title,
      detail: f.detail,
      recommendation: f.recommendation,
    })),
  });
}
