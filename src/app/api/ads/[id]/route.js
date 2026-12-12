/**
 * Next.js App Router API: DELETE /api/ads/[id]
 */
import fs from "fs";
import { NextResponse } from "next/server";
import { getRequestSession } from "@/lib/auth";
import {
  ADS_IMG_DIR,
  getMongoContext,
  readLocalAds,
  safeResolve,
  writeLocalAds,
} from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(_request, { params }) {
  if (!(await getRequestSession())) {
    return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
  }
  const { id: targetId } = await params;
  if (!/^[A-Za-z0-9_-]+$/.test(targetId || "")) {
    return NextResponse.json({ error: "Invalid ad ID." }, { status: 400 });
  }

  const ctx = await getMongoContext();
  if (ctx.isMongo && ctx.collection) {
    try {
      const result = await ctx.collection.deleteOne({ id: targetId });
      if (result.deletedCount === 0) {
        return NextResponse.json({ error: "Ad banner not found." }, { status: 404 });
      }
      return NextResponse.json({ ok: true, id: targetId });
    } catch (err) {
      return NextResponse.json(
        { error: "Failed to delete ad banner: " + err.message },
        { status: 500 }
      );
    }
  }

  const ads = readLocalAds();
  const index = ads.findIndex((item) => item.id === targetId);
  if (index === -1) {
    return NextResponse.json({ error: "Ad banner not found." }, { status: 404 });
  }
  const [removed] = ads.splice(index, 1);
  writeLocalAds(ads);

  if (removed?.fileName) {
    const targetPath = safeResolve(ADS_IMG_DIR, "/" + removed.fileName);
    if (targetPath && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
  }
  return NextResponse.json({ ok: true, id: targetId });
}
