import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createCheckout, applyBypassUnlock, SINGLE_PRICE_USD, BUNDLE_PRICE_USD } from "@/server/payments";

const Body = z.object({
  scan_id: z.string().min(1),
  bundle: z.boolean().optional(),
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
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }

  const scan = await prisma.scan.findUnique({ where: { id: parsed.data.scan_id } });
  if (!scan) {
    return NextResponse.json({ error: "scan_not_found" }, { status: 404 });
  }

  const result = await createCheckout({
    scanId: scan.id,
    bundle: parsed.data.bundle ?? false,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error ?? "checkout_failed" }, { status: 500 });
  }
  return NextResponse.json({
    url: result.url,
    bypass: Boolean(result.bypass),
    amount_cents: parsed.data.bundle ? BUNDLE_PRICE_USD : SINGLE_PRICE_USD,
    session_id: result.sessionId,
  });
}

export async function GET(req: Request) {
  // Dev-bypass handshake: ?scan_id=...&bypass=1 from the checkout success page.
  const url = new URL(req.url);
  const scanId = url.searchParams.get("scan_id");
  const bypass = url.searchParams.get("bypass");
  if (!scanId) {
    return NextResponse.json({ error: "scan_id_required" }, { status: 400 });
  }
  if (bypass === "1") {
    await applyBypassUnlock(scanId);
    return NextResponse.redirect(new URL(`/scans/${scanId}?unlocked=1`, url.origin));
  }
  return NextResponse.json({ error: "no_action" }, { status: 400 });
}
