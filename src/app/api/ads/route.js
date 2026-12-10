/**
 * Next.js App Router API: GET & POST /api/ads
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { NextResponse } from "next/server";
import { Binary } from "mongodb";
import { getRequestSession } from "@/lib/auth";
import {
  ADS_IMG_DIR,
  ensureLocalStorage,
  getMongoContext,
  readLocalAds,
  writeLocalAds,
} from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const EXT_FROM_MIME = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export async function GET(request) {
  if (!getRequestSession(request)) {
    return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
  }
  const ctx = await getMongoContext();
  if (ctx.isMongo && ctx.collection) {
    try {
      const ads = await ctx.collection
        .find({}, { projection: { _id: 0, id: 1, name: 1, url: 1, createdAt: 1 } })
        .sort({ createdAt: -1 })
        .toArray();
      return NextResponse.json({ ads });
    } catch (err) {
      return NextResponse.json(
        { error: "Failed to query MongoDB ads: " + err.message },
        { status: 500 }
      );
    }
  }
  return NextResponse.json({ ads: readLocalAds() });
}

export async function POST(request) {
  if (!getRequestSession(request)) {
    return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
  }
  try {
    const body = await request.json();
    const rawName = typeof body?.name === "string" ? body.name.trim() : "";
    const dataUrl = typeof body?.dataUrl === "string" ? body.dataUrl : "";
    const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
    if (!match) {
      return NextResponse.json(
        { error: "Only PNG, JPG, or WEBP image data URLs are supported." },
        { status: 400 }
      );
    }

    const mime = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
    const ext = EXT_FROM_MIME[mime];
    const buffer = Buffer.from(match[2], "base64");
    if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Image file size must be under 10 MB." },
        { status: 400 }
      );
    }

    const id = "ad_" + Date.now() + "_" + crypto.randomBytes(3).toString("hex");
    const safeName = (rawName || `Custom Banner ${new Date().toLocaleDateString("en-GB")}`).slice(0, 80);
    const createdAt = new Date().toISOString();

    const ctx = await getMongoContext();
    if (ctx.isMongo && ctx.collection) {
      const url = `/api/ads/${id}/image`;
      await ctx.collection.insertOne({
        id,
        name: safeName,
        mime,
        ext,
        imageData: new Binary(buffer),
        url,
        createdAt,
      });
      return NextResponse.json(
        { ad: { id, name: safeName, url, createdAt } },
        { status: 201 }
      );
    }

    const fileName = `${id}.${ext}`;
    ensureLocalStorage();
    fs.writeFileSync(path.join(ADS_IMG_DIR, fileName), buffer);
    const ad = {
      id,
      name: safeName,
      fileName,
      url: `/api/ads/${id}/image`,
      createdAt,
    };
    const ads = readLocalAds();
    ads.unshift(ad);
    writeLocalAds(ads);
    return NextResponse.json({ ad }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Failed to save ad banner." },
      { status: 400 }
    );
  }
}
