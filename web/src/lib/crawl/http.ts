// HTTP fetchers for robots.txt, sitemap.xml, and the homepage itself.
// All entry points handle timeouts, missing files, and non-200s gracefully.
//
// Redirects are walked MANUALLY so every hop's host can be re-validated against
// the SSRF guard — a public page that 302s to 169.254.169.254 must be blocked.
// Response bodies are capped so a hostile multi-megabyte page can't blow the
// heap or the function-time budget.

import { assertPublicHost } from "./ssrf";

export interface FetchResult {
  ok: boolean;
  status: number;
  body?: string;
  error?: string;
  redirectUrl?: string;
}

const DEFAULT_TIMEOUT_MS = 12_000;
const MAX_REDIRECTS = 5;
export const MAX_HTML_BYTES = 2_000_000; // 2 MB cap on any fetched body
const DEFAULT_USER_AGENT =
  "AgentReadinessBot/0.1 (+https://agentic-readiness.example)";

export interface FetchOpts {
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
  followRedirects?: boolean;
  maxRedirects?: number;
}

function ua() {
  return DEFAULT_USER_AGENT;
}

// Read a response body but stop once MAX_HTML_BYTES is exceeded.
async function readCapped(response: Response): Promise<string> {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > MAX_HTML_BYTES) {
    throw new Error("body_too_large");
  }
  if (!response.body) {
    const text = await response.text();
    return text.length > MAX_HTML_BYTES ? text.slice(0, MAX_HTML_BYTES) : text;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let out = "";
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_HTML_BYTES) {
      out += decoder.decode(value, { stream: true });
      await reader.cancel();
      return out.slice(0, MAX_HTML_BYTES);
    }
    out += decoder.decode(value, { stream: true });
  }
  out += decoder.decode();
  return out;
}

export async function fetchText(
  url: string,
  opts: FetchOpts = {},
): Promise<FetchResult> {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    headers = {},
    maxRedirects = MAX_REDIRECTS,
  } = opts;

  const controller = new AbortController();
  const outerSignal = opts.signal;
  const onAbort = () => controller.abort();
  if (outerSignal) outerSignal.addEventListener("abort", onAbort);
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let current = url;
    let hops = 0;
    for (;;) {
      // Re-validate the host of every hop before we connect to it.
      let hostname: string;
      try {
        hostname = new URL(current).hostname;
      } catch {
        return { ok: false, status: 0, error: "invalid_url" };
      }
      const guard = await assertPublicHost(hostname);
      if (!guard.ok) {
        return { ok: false, status: 0, error: guard.reason ?? "blocked_host" };
      }

      const response = await fetch(current, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": ua(),
          accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "accept-language": "en;q=0.8",
          ...headers,
        },
      });

      const status = response.status;
      const isRedirect = status >= 300 && status < 400;
      const location = response.headers.get("location");

      if (isRedirect && location && opts.followRedirects !== false) {
        if (hops >= maxRedirects) {
          return { ok: false, status, error: "too_many_redirects" };
        }
        // Drain and discard the redirect body.
        await response.body?.cancel();
        current = new URL(location, current).toString();
        hops += 1;
        continue;
      }

      const body = await readCapped(response);
      return {
        ok: status >= 200 && status < 300,
        status,
        body,
        redirectUrl: current !== url ? current : undefined,
      };
    }
  } catch (err) {
    const msg = (err as Error)?.message ?? String(err);
    return { ok: false, status: 0, error: msg };
  } finally {
    clearTimeout(timer);
    if (outerSignal) outerSignal.removeEventListener("abort", onAbort);
  }
}

export async function fetchHtml(
  url: string,
  opts?: FetchOpts,
): Promise<FetchResult> {
  return fetchText(url, { ...opts, headers: { accept: "text/html,*/*" } });
}

export async function fetchRobotsTxt(origin: string): Promise<FetchResult> {
  return fetchText(`${origin}/robots.txt`);
}

export async function fetchSitemap(origin: string): Promise<FetchResult> {
  return fetchText(`${origin}/sitemap.xml`);
}
