import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  let dbOk = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch {
    dbOk = false;
  }
  // Keep the public health check fingerprint-free: no env name, no LLM provider.
  return NextResponse.json({ ok: true, db: dbOk });
}
