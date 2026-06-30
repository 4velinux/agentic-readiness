import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Agentic & LLM Readiness — AI Search Audit",
  description:
    "See whether your website is ready to be found, understood, trusted, and recommended by AI agents.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bg text-ink">
        <header className="border-b border-line">
          <div className="max-w-5xl mx-auto flex items-center justify-between px-6 py-4">
            <Link href="/" className="flex items-center gap-2">
              <span className="inline-block w-7 h-7 rounded bg-gradient-to-br from-accent to-accent2" />
              <span className="font-semibold tracking-tight">
                Agentic &amp; LLM Readiness
              </span>
            </Link>
            <nav className="flex items-center gap-2 text-sm">
              <Link href="/#how" className="btn btn-ghost">
                How it works
              </Link>
              <Link href="/#faq" className="btn btn-ghost">
                FAQ
              </Link>
              <Link href="/scan" className="btn btn-primary">
                Audit a site
              </Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="border-t border-line mt-24">
          <div className="max-w-5xl mx-auto px-6 py-8 text-sm muted flex justify-between">
            <span>© {new Date().getFullYear()} Agentic Readiness</span>
            <span>
              Built for marketers who want AI agents to actually find them.
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
