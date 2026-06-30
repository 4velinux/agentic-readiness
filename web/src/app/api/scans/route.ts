import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { normalizeUrl } from "@/lib/normalize";
import { runScan } from "@/server/scan";

const Body = z.object({
  url: z.string().min(1),
  email: z.string().email().optional(),
  tier: z.enum(["free", "paid"]).default("free"),
});

export async function POST(req: Request) {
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
