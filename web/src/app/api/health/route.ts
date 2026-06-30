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
  return NextResponse.json({
    ok: true,
    db: dbOk,
    env: process.env.NODE_ENV ?? "development",
    llm: process.env.LLM_PROVIDER ?? "mock",
  });
}
