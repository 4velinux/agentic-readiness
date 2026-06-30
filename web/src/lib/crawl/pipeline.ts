// The full crawl pipeline for a single scan. Pure orchestration.
// Steps: fetch homepage → fetch robots.txt → fetch sitemap.xml → extract
//        → return PageExtraction enriched with status_code and confidence flags.
// No side effects beyond fetch(); pure and testable.

import { extractFromHtml, type PageExtraction } from "./extract";
import {
  fetchHtml,
  fetchRobotsTxt,
  fetchSitemap,
  type FetchResult,
} from "./http";
import { originOf } from "../normalize";

export interface CrawlResult {
  url: string;
  finalUrl: string;
  statusCode: number;
  extraction: PageExtraction;
  metadata: {
    robots: { ok: boolean; status: number; snippet?: string };
    sitemap: { ok: boolean; status: number; snippet?: string };
    redirected: boolean;
    lowTextConfidence: boolean;
  };
}

export async function crawl(
  inputUrl: string,
  opts?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<CrawlResult> {
  // 1. Homepage
  const homepage: FetchResult = await fetchHtml(inputUrl, {
    signal: opts?.signal,
    timeoutMs: opts?.timeoutMs,
  });

  const redirected = Boolean(
    homepage.redirectUrl && homepage.redirectUrl !== inputUrl,
  );
  const finalUrl = homepage.redirectUrl ?? inputUrl;

  if (!homepage.ok || !homepage.body) {
    // Even on failure, surface what we got back.
    return {
      url: inputUrl,
      finalUrl,
      statusCode: homepage.status,
      extraction: extractFromHtml("", finalUrl),
      metadata: {
        robots: { ok: false, status: 0 },
        sitemap: { ok: false, status: 0 },
        redirected,
        lowTextConfidence: true,
      },
    };
  }

  const extraction = extractFromHtml(homepage.body, finalUrl);
  extraction.status_code = homepage.status;
  const cleanChars = extraction.clean_text.length;

  // 2. robots.txt + sitemap.xml (best-effort, never block)
  const origin = originOf(finalUrl);
  const [robots, sitemap] = await Promise.all([
    fetchRobotsTxt(origin),
    fetchSitemap(origin),
  ]);

  return {
    url: inputUrl,
    finalUrl,
    statusCode: homepage.status,
    extraction,
    metadata: {
      robots: {
        ok: robots.ok,
        status: robots.status,
        snippet: robots.body?.slice(0, 500),
      },
      sitemap: {
        ok: sitemap.ok,
        status: sitemap.status,
        snippet: sitemap.body?.slice(0, 500),
      },
      redirected,
      lowTextConfidence: cleanChars < 500,
    },
  };
}
