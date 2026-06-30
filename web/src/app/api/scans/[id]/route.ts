import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { CATEGORY_BY_ID } from "@/lib/scoring/categories";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const scan = await prisma.scan.findUnique({
    where: { id },
    include: {
      scores: true,
      findings: true,
      report: true,
      payment: true,
    },
  });

  if (!scan) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  // Build the public-facing payload (teaser: overall + worst + top finding).
  const isPaid = Boolean(scan.tier === "paid" || scan.payment?.status === "paid");
  const sortedScores = scan.scores.sort(
    (a, b) => a.score / a.maxScore - b.score / b.maxScore,
  );
  const worst = sortedScores[0];

  const teaser = scan.report
    ? {
        scan_id: scan.id,
        url: scan.url,
        status: scan.status,
        tier: scan.tier,
        unlocked: isPaid,
        overall_score: scan.report.overallScore,
        executive_summary: scan.report.executiveSummary,
        worst_category: worst
          ? {
              category: worst.category,
              label: CATEGORY_BY_ID[worst.category as keyof typeof CATEGORY_BY_ID]?.label ?? worst.category,
              score: worst.score,
              max_score: worst.maxScore,
            }
          : null,
        top_finding: scan.findings[0]
          ? {
              severity: scan.findings[0].severity,
              title: scan.findings[0].title,
              category: scan.findings[0].category,
            }
          : null,
      }
    : {
        scan_id: scan.id,
        url: scan.url,
        status: scan.status,
        tier: scan.tier,
        error: scan.errorMsg,
      };

  if (!isPaid) {
    return NextResponse.json(teaser);
  }

  // Full paid report payload.
  return NextResponse.json({
    ...teaser,
    scores: scan.scores,
    findings: scan.findings,
    report: scan.report
      ? {
          ...scan.report,
          structuredFacts: scan.report.structuredFacts
            ? JSON.parse(scan.report.structuredFacts)
            : null,
          llmUnderstanding: scan.report.llmUnderstanding
            ? JSON.parse(scan.report.llmUnderstanding)
            : null,
          recommendationReadiness: scan.report.recommendationReadiness
            ? JSON.parse(scan.report.recommendationReadiness)
            : null,
          roadmap: scan.report.roadmap ? JSON.parse(scan.report.roadmap) : [],
        }
      : null,
  });
}
