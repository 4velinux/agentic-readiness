import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { CATEGORY_BY_ID } from "@/lib/scoring/categories";
import { ScanPoller } from "./poller";
import { PrintButton } from "./print-button";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ unlocked?: string }>;
}

const STATUS_LABELS: Record<string, string> = {
  created: "Starting up…",
  crawling: "Fetching homepage, robots.txt, sitemap.xml…",
  extracted: "Parsing HTML and extracting facts…",
  scoring: "Calculating 8-category score…",
  analyzing: "Running AI analysis (mock by default)…",
  report_ready: "Report ready",
  paid: "Paid — full report unlocked",
  failed: "Scan failed",
};

export default async function ScanReportPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { unlocked } = await searchParams;

  const scan = await prisma.scan.findUnique({
    where: { id },
    include: {
      scores: true,
      findings: true,
      report: true,
      payment: true,
    },
  });
  if (!scan) return notFound();

  const isPaid =
    scan.tier === "paid" ||
    scan.payment?.status === "paid" ||
    unlocked === "1";

  const sortedScores = [...scan.scores].sort(
    (a, b) => a.score / a.maxScore - b.score / b.maxScore,
  );
  const worst = sortedScores[0];
  const topFinding = scan.findings[0];

  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      <ScanPoller id={scan.id} initialStatus={scan.status} />
      {/* Status bar */}
      <div className="flex items-center justify-between">
        <Link href="/" className="muted text-sm hover:text-ink">
          ← home
        </Link>
        <div className="badge">
          {STATUS_LABELS[scan.status] ?? scan.status}
        </div>
      </div>

      {/* Headline */}
      <section className="text-center mt-10">
        <div className="muted text-sm uppercase tracking-wider">
          {scan.status === "failed"
            ? "Scan failed"
            : "Overall readiness score"}
        </div>
        <div className="text-7xl font-semibold tracking-tight mt-4">
          {scan.report?.overallScore ?? "—"}
          <span className="muted text-2xl">/100</span>
        </div>
        {scan.report?.executiveSummary && (
          <p className="muted mt-6 max-w-xl mx-auto leading-relaxed">
            {scan.report.executiveSummary}
          </p>
        )}
        {scan.status === "failed" && scan.errorMsg && (
          <p className="text-bad mt-6">{scan.errorMsg}</p>
        )}
      </section>

      {/* Teaser block (always visible) */}
      {worst && scan.report && (
        <section className="grid md:grid-cols-2 gap-6 mt-12">
          <div className="card">
            <div className="label">Weakest category</div>
            <div className="text-2xl font-semibold mt-1">
              {CATEGORY_BY_ID[worst.category as keyof typeof CATEGORY_BY_ID]?.label ?? worst.category}
            </div>
            <div className="muted mt-2">
              {worst.score}/{worst.maxScore} points
            </div>
          </div>
          {topFinding && (
            <div className="card">
              <div className="label">Top finding</div>
              <div className="text-lg font-semibold mt-1">{topFinding.title}</div>
              <div className="flex gap-2 mt-3">
                <SeverityBadge severity={topFinding.severity as "info" | "low" | "medium" | "high" | "critical"} />
                <span className="badge">{topFinding.category}</span>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Paywall CTA */}
      {!isPaid && scan.status === "report_ready" && (
        <section className="card mt-12">
          <div className="text-center">
            <h2 className="text-2xl font-semibold tracking-tight">
              Unlock the full report
            </h2>
            <p className="muted mt-3 max-w-md mx-auto">
              Get all 8 category breakdowns, every finding with severity,
              structured facts, an LLM understanding summary, a
              recommendation-readiness simulation, and a prioritized fix-it
              roadmap.
            </p>
            <div className="flex gap-3 mt-6 justify-center">
              <Link
                href={`/checkout?scan_id=${scan.id}`}
                className="btn btn-primary text-base px-6 py-3"
              >
                Pay $29 — single site
              </Link>
            </div>
            <p className="text-xs muted mt-4">
              Need audits for multiple sites?{" "}
              <Link href={`/checkout?scan_id=${scan.id}&bundle=1`} className="text-accent">
                $79 five-site bundle →
              </Link>
            </p>
          </div>
        </section>
      )}

      {/* Paid content */}
      {isPaid && scan.report && (
        <FullReport report={scan.report} scores={scan.scores} findings={scan.findings} />
      )}
    </div>
  );
}

function FullReport({
  report,
  scores,
  findings,
}: {
  report: {
    id: string;
    scanId: string;
    overallScore: number;
    executiveSummary: string;
    structuredFacts: string;
    llmUnderstanding: string;
    recommendationReadiness: string;
    roadmap: string;
    unlocked: boolean;
    unlockedAt: Date | null;
  };
  scores: { id: string; category: string; score: number; maxScore: number; explanation: string; positiveSignals: string; negativeSignals: string; recommendations: string }[];
  findings: { id: string; severity: string; category: string; title: string; detail: string; recommendation: string }[];
}) {
  const structuredFacts = report.structuredFacts ? JSON.parse(report.structuredFacts) : null;
  const llm = report.llmUnderstanding ? JSON.parse(report.llmUnderstanding) : null;
  const rec = report.recommendationReadiness
    ? JSON.parse(report.recommendationReadiness)
    : null;
  const roadmap = report.roadmap ? JSON.parse(report.roadmap) : [];

  return (
    <>
      <div className="mt-8 flex justify-end">
        <PrintButton />
      </div>
      {/* All scores */}
      <section className="mt-6">
        <h2 className="text-2xl font-semibold tracking-tight">Score breakdown</h2>
        <div className="space-y-3 mt-6">
          {scores
            .slice()
            .sort((a, b) => a.score / a.maxScore - b.score / b.maxScore)
            .map((s) => {
              const meta = CATEGORY_BY_ID[s.category as keyof typeof CATEGORY_BY_ID];
              const pct = Math.round((s.score / s.maxScore) * 100);
              const tone =
                pct >= 70
                  ? "bg-good"
                  : pct >= 50
                    ? "bg-accent2"
                    : pct >= 30
                      ? "bg-warn"
                      : "bg-bad";
              return (
                <div key={s.id} className="card">
                  <div className="flex justify-between items-baseline">
                    <div className="font-medium">{meta?.label ?? s.category}</div>
                    <div className="muted text-sm">
                      {s.score}/{s.maxScore}
                    </div>
                  </div>
                  <div className="mt-2 h-2 rounded bg-[#0d0e14]">
                    <div className={`h-2 rounded ${tone}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="muted text-sm mt-2">{s.explanation}</p>
                </div>
              );
            })}
        </div>
      </section>

      {/* Findings */}
      <section className="mt-14">
        <h2 className="text-2xl font-semibold tracking-tight">Findings</h2>
        <div className="space-y-3 mt-6">
          {findings.length === 0 && (
            <p className="muted">No findings — this site is in great shape.</p>
          )}
          {findings.map((f) => (
            <div key={f.id} className="card">
              <div className="flex items-center gap-2">
                <SeverityBadge severity={f.severity as "info" | "low" | "medium" | "high" | "critical"} />
                <span className="badge">{f.category}</span>
              </div>
              <h3 className="text-lg font-semibold mt-2">{f.title}</h3>
              <p className="muted mt-2 leading-relaxed">{f.detail}</p>
              <div className="mt-3 text-sm">
                <span className="text-accent">→ </span>
                <span className="muted">{f.recommendation}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Structured facts */}
      {structuredFacts && (
        <section className="mt-14">
          <h2 className="text-2xl font-semibold tracking-tight">Structured facts</h2>
          <pre className="card mt-6 text-xs overflow-x-auto whitespace-pre-wrap">
            {JSON.stringify(structuredFacts, null, 2)}
          </pre>
        </section>
      )}

      {/* LLM understanding + recommendation */}
      {(llm || rec) && (
        <section className="mt-14 grid md:grid-cols-2 gap-6">
          {llm && (
            <div className="card">
              <h3 className="text-lg font-semibold">LLM understanding</h3>
              <p className="muted mt-2 leading-relaxed">
                {llm.business_summary || "—"}
              </p>
              {Array.isArray(llm.target_customers) && llm.target_customers.length > 0 && (
                <div className="mt-3 text-sm">
                  <span className="text-accent">→ </span>
                  <span className="muted">
                    Targets: {llm.target_customers.join(", ")}
                  </span>
                </div>
              )}
            </div>
          )}
          {rec && (
            <div className="card">
              <h3 className="text-lg font-semibold">Recommendation readiness</h3>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="text-3xl font-semibold tracking-tight">
                  {rec.would_recommend}
                </span>
                <span className="muted text-sm">
                  ({(rec.confidence * 100).toFixed(0)}% confidence)
                </span>
              </div>
              <p className="muted mt-3 leading-relaxed">{rec.likely_ai_summary}</p>
              {Array.isArray(rec.best_fit_queries) && rec.best_fit_queries.length > 0 && (
                <div className="mt-3 text-sm">
                  <div className="label">Best-fit queries</div>
                  <ul className="list-disc list-inside muted">
                    {rec.best_fit_queries.map((q: string) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Roadmap */}
      {Array.isArray(roadmap) && roadmap.length > 0 && (
        <section className="mt-14">
          <h2 className="text-2xl font-semibold tracking-tight">
            Prioritized fix-it roadmap
          </h2>
          <ol className="mt-6 space-y-3 list-decimal list-inside">
            {roadmap.map((step: string, i: number) => (
              <li key={i} className="card">
                <p className="leading-relaxed">{step}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

function SeverityBadge({
  severity,
}: {
  severity: "info" | "low" | "medium" | "high" | "critical";
}) {
  const cls =
    severity === "critical" || severity === "high"
      ? "badge-bad"
      : severity === "medium"
        ? "badge-warn"
        : severity === "info"
          ? "badge-info"
          : "badge-good";
  return <span className={`badge ${cls}`}>{severity}</span>;
}
