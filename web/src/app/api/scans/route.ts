import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { normalizeUrl } from "@/lib/normalize";
import { assertPublicHost } from "@/lib/crawl/ssrf";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { runScan } from "@/server/scan";

const Body = z.object({
  url: z.string().min(1),
  email: z.string().email().optional(),
  tier: z.enum(["free", "paid"]).default("free"),
});

const SCAN_LIMIT = 10; // requests
const SCAN_WINDOW_MS = 60_000; // per minute per IP

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = rateLimit(`scans:${ip}`, SCAN_LIMIT, SCAN_WINDOW_MS);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_input", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const norm = normalizeUrl(parsed.data.url);
  if (!norm.ok) {
    return NextResponse.json({ error: "invalid_url", reason: norm.reason }, { status: 400 });
  }

  // SSRF guard: reject at submission time any host that resolves to a
  // private/loopback/link-local/metadata address (blocks DNS-rebinding and
  // decimal/hex/octal IP encodings). Redirect hops are re-checked in the crawler.
  let hostname: string;
  try {
    hostname = new URL(norm.normalized).hostname;
  } catch {
    return NextResponse.json({ error: "invalid_url", reason: "parse_failed" }, { status: 400 });
  }
  const guard = await assertPublicHost(hostname);
  if (!guard.ok) {
    return NextResponse.json(
      { error: "blocked_url", reason: guard.reason ?? "blocked_host" },
      { status: 400 },
    );
  }

  const scan = await prisma.scan.create({
    data: {
      url: norm.normalized,
      normalizedUrl: norm.normalized,
      email: parsed.data.email ?? null,
      tier: parsed.data.tier,
      status: "created",
    },
  });

  // Kick off the pipeline in the background. In Vercel production we'd use
  // Inngest or QStash; for MVP we accept that background calls may be cut off
  // at function timeout — the API contract still returns the scan id and the
  // client polls until status === 'report_ready'.
  void runScan(scan.id).catch((err) => {
    console.error("[runScan] failed for", scan.id, err);
  });

  return NextResponse.json(
    {
      scan_id: scan.id,
      status: scan.status,
      url: scan.url,
    },
    { status: 202 },
  );
}
