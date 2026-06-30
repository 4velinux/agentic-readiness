// HTTP fetchers for robots.txt, sitemap.xml, and the homepage itself.
// All entry points handle timeouts, missing files, and non-200s gracefully.

export interface FetchResult {
  ok: boolean;
  status: number;
  body?: string;
  error?: string;
  redirectUrl?: string;
}

const DEFAULT_TIMEOUT_MS = 12_000;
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

export async function fetchText(
  url: string,
  opts: FetchOpts = {},
): Promise<FetchResult> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, headers = {} } = opts;

  const controller = new AbortController();
  const outerSignal = opts.signal;
  const onAbort = () => controller.abort();
  if (outerSignal) outerSignal.addEventListener("abort", onAbort);
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: opts.followRedirects === false ? "manual" : "follow",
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
    const body = await response.text();
    return {
      ok: status >= 200 && status < 300,
      status,
      body,
      redirectUrl: response.url !== url ? response.url : undefined,
    };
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
