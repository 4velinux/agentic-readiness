// Seed a single demo scan with a complete, unlocked report so a fresh database
// renders something useful immediately (db:seed). Network-free: scores are
// derived from the canonical category weights, not a live crawl.

import { PrismaClient } from "@prisma/client";
import { CATEGORIES } from "../src/lib/scoring/categories";

const prisma = new PrismaClient();

async function main() {
  const url = "https://demo.example.com/";
  // Clean any previous demo row so the seed is idempotent.
  await prisma.scan.deleteMany({ where: { url } });

  const scan = await prisma.scan.create({
    data: {
      url,
      normalizedUrl: url,
      tier: "paid",
      status: "report_ready",
    },
  });

  // Demo scores: award ~65% of each category's weight.
  const scores = CATEGORIES.map((c) => {
    const score = Math.round(c.weight * 0.65 * 10) / 10;
    return {
      scanId: scan.id,
      category: c.id,
      score,
      maxScore: c.weight,
      confidence: 0.7,
      explanation: `Demo ${c.label} score for the seeded example site.`,
      positiveSignals: JSON.stringify(["Clear homepage title"]),
      negativeSignals: JSON.stringify(["No JSON-LD structured data"]),
      recommendations: JSON.stringify([
        "Add Organization + FAQPage JSON-LD schema.",
      ]),
    };
  });
  await prisma.score.createMany({ data: scores });

  const overall = Math.round(scores.reduce((s, x) => s + x.score, 0));

  await prisma.finding.create({
    data: {
      scanId: scan.id,
      severity: "high",
      category: "structured_facts",
      title: "No structured data (JSON-LD) on the homepage",
      detail:
        "Agents rely on JSON-LD to extract citable facts. None was found on the demo site.",
      recommendation:
        "Add Organization, FAQPage, and Product/Service JSON-LD blocks.",
    },
  });

  await prisma.report.create({
    data: {
      scanId: scan.id,
      overallScore: overall,
      executiveSummary:
        "Demo Example is partially ready for AI agents to find, understand, and recommend it. Biggest gap: structured fact capture.",
      structuredFacts: JSON.stringify({
        title: "Demo Example",
        description: "A seeded example business for local development.",
        json_ld_count: 0,
      }),
      llmUnderstanding: JSON.stringify({
        business_summary: "A seeded example SaaS business.",
        category: "saas",
        confidence: 0.7,
      }),
      recommendationReadiness: JSON.stringify({
        would_recommend: "maybe",
        priority_fixes: ["Add JSON-LD structured data", "Add customer proof"],
      }),
      roadmap: JSON.stringify([
        "Add Organization + FAQPage JSON-LD",
        "Add testimonials and case studies",
        "Publish an llms.txt file",
      ]),
      unlocked: true,
      unlockedAt: new Date(),
    },
  });

  await prisma.payment.create({
    data: {
      scanId: scan.id,
      amountCents: 2900,
      status: "paid",
      paidAt: new Date(),
    },
  });

  console.log(`Seeded demo scan ${scan.id} (overall ${overall}/100).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
