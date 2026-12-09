/**
 * Next.js App Router API: GET /api/health
 */
import { NextResponse } from "next/server";
import { getMongoContext } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getMongoContext();
  return NextResponse.json({
    ok: true,
    db: ctx.isMongo ? "mongodb" : "local",
    dbName: ctx.dbName,
    ...(ctx.isMongo ? {} : { error: ctx.error }),
  });
}
