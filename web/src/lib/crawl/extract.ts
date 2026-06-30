// Deterministic HTML extraction. Pure function. No network. No LLM.
// Implements the PageExtraction contract from schemas/page-extraction.schema.json.

import * as cheerio from "cheerio";

export interface PageExtraction {
  url: string;
  status_code: number;
  metadata: {
    title: string | null;
    description: string | null;
    canonical: string | null;
    noindex: boolean;
  };
  headings: {
    h1: string[];
    h2: string[];
    h3: string[];
  };
  json_ld: unknown[];
  links: string[];
  clean_text: string;
  detected_facts: {
    emails: string[];
    phones: string[];
    socials: Array<{ platform: string; url: string }>;
  };
}

const EMPTY: PageExtraction = {
  url: "",
  status_code: 0,
  metadata: { title: null, description: null, canonical: null, noindex: false },
  headings: { h1: [], h2: [], h3: [] },
  json_ld: [],
  links: [],
  clean_text: "",
  detected_facts: { emails: [], phones: [], socials: [] },
};

export function extractFromHtml(html: string, url: string): PageExtraction {
  if (!html || html.length < 4) return { ...EMPTY, url };

  const $ = cheerio.load(html) as unknown as cheerio.CheerioAPI;
  // Cheerio 1.x overloads make `load()` return `Root` instead of
  // `CheerioAPI` in some TS configurations. Cast to keep the working
  // public surface.


  // metadata
  const title =
    $("head > title").first().text().trim() ||
    $('meta[property="og:title"]').attr("content")?.trim() ||
    null;
  const description =
    $('meta[name="description"]').attr("content")?.trim() ||
    $('meta[property="og:description"]').attr("content")?.trim() ||
    null;
  const canonical =
    $('link[rel="canonical"]').attr("href")?.trim() ||
    null;

  // noindex: any of the meta robots tag with noindex, or x-robots-tag equivalent.
  const robotsMeta = $('meta[name="robots"]').attr("content")?.toLowerCase() ?? "";
  const xRobotsTagMatch = (html.match(/x-robots-tag\s*:\s*([^\n]+)/i) || [])[1];
  const robotsHeaderBlob = (xRobotsTagMatch || "").toLowerCase();
  const noindex =
    /\bnoindex\b/.test(robotsMeta) || /\bnoindex\b/.test(robotsHeaderBlob);

  // headings
  const headings = {
    h1: collect($, "h1"),
    h2: collect($, "h2"),
    h3: collect($, "h3"),
  };

  // JSON-LD
  const json_ld: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const text = $(el).contents().text();
    if (!text) return;
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) json_ld.push(...parsed);
      else json_ld.push(parsed);
    } catch {
      /* skip malformed JSON-LD */
    }
  });

  // links (internal + external, dedupe, ignore mailto/tel/javascript)
  const linkSet = new Set<string>();
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;
    const trimmed = href.trim();
    if (!trimmed) return;
    if (/^(javascript:|data:|#)/i.test(trimmed)) return;
    try {
      const resolved = new URL(trimmed, url).toString();
      linkSet.add(resolved);
    } catch {
      /* ignore */
    }
  });

  // clean text — strip scripts/styles/nav and concatenate visible text
  $(
    "script, style, noscript, iframe, header nav, footer nav, [aria-hidden='true']",
  ).remove();
  const clean = $("body").text() || cheerio.load(html).root().text();
  const clean_text = clean.replace(/\s+/g, " ").trim().slice(0, 50_000);

  // detected facts
  const detected_facts = extractFacts(html, clean_text);

  return {
    url,
    status_code: 200, // populated by caller
    metadata: { title, description, canonical, noindex },
    headings,
    json_ld,
    links: [...linkSet].slice(0, 500),
    clean_text,
    detected_facts,
  };
}

function collect(
  $: cheerio.CheerioAPI,
  selector: string,
  limit = 25,
): string[] {
  const out: string[] = [];
  $(selector).each((i, el) => {
    if (i >= limit) return;
    const t = $(el).text().trim().replace(/\s+/g, " ");
    if (t) out.push(t);
  });
  return out;
}

function extractFacts(
  html: string,
  text: string,
): PageExtraction["detected_facts"] {
  // Greedy match: [local]@[host.tld] where tld is 2-6 letters and host
  // is at least one sub-domain-style segment. Anchored so we don't grab
  // address-like strings (e.g. "12.3.4") as emails.
  const EMAIL_RE =
    /\b[a-zA-Z0-9._+-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,6}\b/g;
  const PHONE_RE =
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}/g;

  const emails = [
    ...new Set((html.match(EMAIL_RE) || []).slice(0, 25)),
  ].map((s) => s.toLowerCase());
  const phones = [...new Set((text.match(PHONE_RE) || []).slice(0, 25))];

  const SOCIAL_HOSTS: Record<string, string> = {
    "twitter.com": "twitter",
    "x.com": "twitter",
    "linkedin.com": "linkedin",
    "facebook.com": "facebook",
    "instagram.com": "instagram",
    "youtube.com": "youtube",
    "github.com": "github",
    "tiktok.com": "tiktok",
  };

  const socials: PageExtraction["detected_facts"]["socials"] = [];
  const socialLinks = new Set<string>();
  const linkRe = /\bhref\s*=\s*["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = linkRe.exec(html))) {
    const href = m[1];
    for (const host of Object.keys(SOCIAL_HOSTS)) {
      if (href.includes(host)) {
        const clean = href.replace(/^["'`]+|["'`]+$/g, "");
        socialLinks.add(clean);
      }
    }
  }
  for (const url of socialLinks) {
    for (const [host, platform] of Object.entries(SOCIAL_HOSTS)) {
      if (url.includes(host)) socials.push({ platform, url });
    }
  }

  return { emails, phones, socials };
}
