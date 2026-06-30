import Link from "next/link";

export default function HomePage() {
  return (
    <div className="max-w-5xl mx-auto px-6">
      {/* Hero */}
      <section className="py-20 md:py-32 text-center">
        <div className="badge mb-6">Audit · Not a ranking promise</div>
        <h1 className="text-4xl md:text-6xl font-semibold tracking-tight leading-tight max-w-3xl mx-auto">
          See whether your website is{" "}
          <span className="bg-gradient-to-r from-accent to-accent2 bg-clip-text text-transparent">
            ready to be found, understood, trusted, and recommended
          </span>{" "}
          by AI agents.
        </h1>
        <p className="muted text-lg mt-6 max-w-2xl mx-auto">
          We don&apos;t promise ChatGPT rankings. We audit the machine-reading path
          your site exposes to AI search and agents. Free teaser in 60 seconds.
          Full report from $29.
        </p>
        <div className="mt-10 flex items-center justify-center gap-3">
          <Link href="/scan" className="btn btn-primary text-base px-6 py-3">
            Audit my website →
          </Link>
          <Link href="#how" className="btn btn-ghost text-base px-6 py-3">
            How it works
          </Link>
        </div>
        <p className="text-xs muted mt-4">
          No signup. No credit card for the teaser.
        </p>
      </section>

      {/* Workflow */}
      <section id="how" className="py-16">
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              step: "01",
              title: "Paste a URL",
              body: "We fetch the homepage, robots.txt, and sitemap.xml — no account needed.",
            },
            {
              step: "02",
              title: "Free teaser in 60s",
              body: "Overall score on a 0–100 scale, your weakest category, and your top finding.",
            },
            {
              step: "03",
              title: "Pay $29 for the full report",
              body: "8-category breakdown, all findings, structured facts, prioritized fix-it roadmap.",
            },
          ].map((card) => (
            <div key={card.step} className="card">
              <div className="font-mono text-accent text-sm">{card.step}</div>
              <div className="text-xl font-semibold mt-2">{card.title}</div>
              <p className="muted mt-2 leading-relaxed">{card.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* What you get */}
      <section className="py-16">
        <div className="grid md:grid-cols-2 gap-10 items-start">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">
              Why we&apos;re different
            </h2>
            <p className="muted mt-4 leading-relaxed">
              SEO tools check keyword rankings. GEO tools check brand mentions in
              AI answers. We audit the path <em>between</em> them — the
              machine-reading layer that decides whether an AI assistant will
              even consider your site.
            </p>
            <ul className="mt-6 space-y-2">
              {[
                "Crawls the homepage, schema markup, and metadata in seconds.",
                "Detects generic AI-style copy that hurts distinctiveness.",
                "Scores on 8 categories with explicit weights and explainable signals.",
                "Recommends concrete fixes — the single top one is JSON-LD schema.",
              ].map((line) => (
                <li key={line} className="flex gap-3">
                  <span className="text-accent">→</span>
                  <span className="muted">{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <div className="label">Sample score breakdown</div>
            <div className="space-y-3 mt-2">
              {[
                ["Structured Fact Capture", 18, 13],
                ["Trust & Evidence", 17, 11],
                ["LLM Understanding", 15, 12],
                ["Web Extract Readiness", 13, 9],
                ["Search Discoverability", 10, 6],
                ["Originality & Voice", 10, 5],
                ["Agent Access", 7, 6],
                ["Recommendation Readiness", 10, 5],
              ].map(([label, max, score]) => (
                <ScoreBar
                  key={label as string}
                  label={label as string}
                  max={max as number}
                  score={score as number}
                />
              ))}
            </div>
            <div className="border-t border-line mt-4 pt-4 flex justify-between items-baseline">
              <span className="muted text-sm">Overall</span>
              <span className="text-3xl font-semibold tracking-tight">67</span>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16">
        <h2 className="text-3xl font-semibold tracking-tight">FAQ</h2>
        <div className="space-y-4 mt-8">
          <FAQ
            q="Will this rank me in ChatGPT, Perplexity, or Google AI answers?"
            a="No. We don't measure rankings — and no tool can guarantee them. We audit whether your site is machine-readable, structured, distinctive, and evidence-rich enough that an AI could confidently cite and recommend you. Whether any given model actually cites you depends on its training data, your category, and your competition."
          />
          <FAQ
            q="What's the difference between this and an SEO audit?"
            a="SEO audits optimize for crawler indexing and keyword ranking. We optimize for the agentic reading path: schema, structured facts, generic-vs-distinctive copy, citation-ready evidence. The two overlap but the priorities are different."
          />
          <FAQ
            q="Do I need to sign up or share my email?"
            a="No for the teaser. Email is optional — only ask if you want a copy of the report by email later."
          />
          <FAQ
            q="What if my site is mostly client-rendered (React/Next.js/Webflow)?"
            a="We'll catch that in the audit. The Cheerio extractor handles server-rendered HTML cleanly; for client-rendered sites we surface a 'low text confidence' warning rather than fake a score."
          />
          <FAQ
            q="Can I get a refund?"
            a="If the scan fails for any reason we'll re-run it free or refund. For delivered reports, contact us within 7 days if the report doesn't match your site."
          />
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 text-center">
        <h2 className="text-3xl md:text-4xl font-semibold tracking-tight max-w-2xl mx-auto">
          Two minutes to know where you stand.
        </h2>
        <Link
          href="/scan"
          className="btn btn-primary text-base px-6 py-3 mt-8 inline-flex"
        >
          Audit my website →
        </Link>
      </section>
    </div>
  );
}

function ScoreBar({
  label,
  max,
  score,
}: {
  label: string;
  max: number;
  score: number;
}) {
  const pct = Math.round((score / max) * 100);
  const tone =
    pct >= 70 ? "bg-good" : pct >= 50 ? "bg-accent2" : pct >= 30 ? "bg-warn" : "bg-bad";
  return (
    <div>
      <div className="flex justify-between text-xs muted">
        <span>{label}</span>
        <span>
          {score}/{max}
        </span>
      </div>
      <div className="mt-1 h-2 bg-[#0d0e14] rounded">
        <div className={`h-2 rounded ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function FAQ({ q, a }: { q: string; a: string }) {
  return (
    <details className="card group">
      <summary className="cursor-pointer list-none flex justify-between items-center">
        <span className="font-medium">{q}</span>
        <span className="muted group-open:rotate-45 transition-transform">+</span>
      </summary>
      <p className="muted mt-3 leading-relaxed">{a}</p>
    </details>
  );
}
