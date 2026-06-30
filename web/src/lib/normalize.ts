// URL normalization. Stable across browsers. Force https if scheme missing.

export interface NormalizeResult {
  ok: true;
  url: string;
  normalized: string;
}
export interface NormalizeError {
  ok: false;
  reason: string;
}

export function normalizeUrl(input: string): NormalizeResult | NormalizeError {
  if (!input || typeof input !== "string") {
    return { ok: false, reason: "empty" };
  }
  let candidate = input.trim();
  if (!candidate) return { ok: false, reason: "empty" };

  // Strip surrounding quotes users sometimes paste.
  candidate = candidate.replace(/^["'`]+|["'`]+$/g, "");
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = "https://" + candidate;
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, reason: "invalid_url" };
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, reason: "unsupported_scheme" };
  }
  if (!url.hostname || !url.hostname.includes(".")) {
    return { ok: false, reason: "invalid_host" };
  }

  // Drop default ports.
  if (
    (url.protocol === "http:" && url.port === "80") ||
    (url.protocol === "https:" && url.port === "443")
  ) {
    url.port = "";
  }

  // Drop trailing slash from host-only URLs to dedupe.
  if (url.pathname === "/") url.pathname = "";
  // Drop hash fragments (often trackers).
  url.hash = "";

  // Lowercase host.
  url.hostname = url.hostname.toLowerCase();

  const normalized = url.toString();
  return { ok: true, url: normalized, normalized };
}

// Extract the bare origin (scheme + host + port) for fetching robots/sitemap.
export function originOf(url: string): string {
  const u = new URL(url);
  return `${u.protocol}//${u.host}`;
}
