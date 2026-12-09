/**
 * Next.js App Router API: GET /api/ads/[id]/image
 */
import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { ADS_IMG_DIR, getMongoContext, readLocalAds, safeResolve } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME_FROM_EXT = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export async function GET(_request, { params }) {
  const { id: rawId } = await params;
  const idOnly = String(rawId || "").replace(/\.[A-Za-z0-9]+$/, "");
  if (!/^[A-Za-z0-9_-]+$/.test(idOnly)) {
    return new NextResponse("Invalid ad ID", { status: 400 });
  }

  const ctx = await getMongoContext();
  if (ctx.isMongo && ctx.collection) {
    try {
      const doc = await ctx.collection.findOne(
        { id: idOnly },
        { projection: { imageData: 1, mime: 1 } }
      );
      if (doc && doc.imageData) {
        const imgBuf = Buffer.isBuffer(doc.imageData)
          ? doc.imageData
          : Buffer.from(doc.imageData.buffer);
        return new NextResponse(imgBuf, {
          status: 200,
          headers: {
            "Content-Type": doc.mime || "image/png",
            "Content-Length": String(imgBuf.length),
            "Cache-Control": "public, max-age=86400",
          },
        });
      }
    } catch {
      // fall through to local check
    }
  }

  const localAds = readLocalAds();
  const found = localAds.find((item) => item.id === idOnly);
  if (found?.fileName) {
    const filePath = safeResolve(ADS_IMG_DIR, "/" + found.fileName);
    if (filePath && fs.existsSync(filePath)) {
      const buf = fs.readFileSync(filePath);
      const ext = path.extname(filePath).toLowerCase();
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": MIME_FROM_EXT[ext] || "image/png",
          "Content-Length": String(buf.length),
          "Cache-Control": "public, max-age=86400",
        },
      });
    }
  }

  return new NextResponse("Not Found", { status: 404 });
}
