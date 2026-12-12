/**
 * MongoDB Atlas singleton & local disk fallback helper for Next.js API routes.
 */
import fs from "fs";
import path from "path";
import dns from "dns";
import { promisify } from "util";
import { MongoClient } from "mongodb";

const DB_NAME = process.env.MONGODB_DB_NAME || "khulna360degree_card";
const DATA_DIR = path.join(process.cwd(), "data");
export const ADS_IMG_DIR = path.join(DATA_DIR, "ads");
const ADS_JSON_PATH = path.join(DATA_DIR, "ads.json");

export function getDbName() {
  return DB_NAME;
}

/**
 * Resolve mongodb+srv:// using an isolated DNS Resolver (8.8.8.8 / 1.1.1.1) so
 * Windows local router DNS (127.0.0.1) never blocks SRV queries inside Next.js.
 */
async function resolveMongoUri(rawUri) {
  if (!rawUri.startsWith("mongodb+srv://")) {
    return rawUri;
  }

  try {
    const parsed = new URL(rawUri);
    const host = parsed.hostname;
    const resolver = new dns.Resolver();
    resolver.setServers(["8.8.8.8", "1.1.1.1"]);

    const resolveSrv = promisify(resolver.resolveSrv.bind(resolver));
    const resolveTxt = promisify(resolver.resolveTxt.bind(resolver));

    const [srvRecords, txtRecords] = await Promise.all([
      resolveSrv(`_mongodb._tcp.${host}`),
      resolveTxt(host).catch(() => []),
    ]);

    if (!Array.isArray(srvRecords) || srvRecords.length === 0) {
      return rawUri;
    }

    const hosts = srvRecords.map((r) => `${r.name}:${r.port}`).join(",");
    const params = new URLSearchParams();

    for (const group of txtRecords) {
      const txtStr = Array.isArray(group) ? group.join("") : String(group);
      const txtParams = new URLSearchParams(txtStr);
      for (const [k, v] of txtParams.entries()) {
        params.set(k, v);
      }
    }

    for (const [k, v] of parsed.searchParams.entries()) {
      params.set(k, v);
    }
    if (!params.has("tls") && !params.has("ssl")) {
      params.set("tls", "true");
    }

    const auth = parsed.username
      ? `${encodeURIComponent(decodeURIComponent(parsed.username))}:${encodeURIComponent(decodeURIComponent(parsed.password))}@`
      : "";
    const dbPath = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "/";
    return `mongodb://${auth}${hosts}${dbPath}?${params.toString()}`;
  } catch {
    return rawUri;
  }
}

export async function getMongoContext() {
  const rawUri = process.env.MONGODB_URI || "";
  if (!rawUri) {
    return {
      isMongo: false,
      dbName: DB_NAME,
      collection: null,
      error: "MONGODB_URI is not configured in .env",
    };
  }

  try {
    if (!globalThis._kmMongoClientPromise) {
      globalThis._kmMongoClientPromise = (async () => {
        const effectiveUri = await resolveMongoUri(rawUri);
        const client = new MongoClient(effectiveUri, {
          serverSelectionTimeoutMS: 8000,
        });
        return client.connect();
      })().catch((err) => {
        globalThis._kmMongoClientPromise = null;
        throw err;
      });
    }

    const client = await globalThis._kmMongoClientPromise;
    const db = client.db(DB_NAME);
    const collection = db.collection("ads");

    if (!globalThis._kmIndexesReady) {
      await collection.createIndex({ id: 1 }, { unique: true });
      await collection.createIndex({ createdAt: -1 });
      globalThis._kmIndexesReady = true;
    }

    return {
      isMongo: true,
      dbName: DB_NAME,
      collection,
      error: null,
    };
  } catch (err) {
    return {
      isMongo: false,
      dbName: DB_NAME,
      collection: null,
      error: err && err.message ? err.message : "MongoDB connection failed",
    };
  }
}

export function ensureLocalStorage() {
  fs.mkdirSync(ADS_IMG_DIR, { recursive: true });
  if (!fs.existsSync(ADS_JSON_PATH)) {
    fs.writeFileSync(ADS_JSON_PATH, "[]\n", "utf8");
  }
}

export function readLocalAds() {
  ensureLocalStorage();
  try {
    const raw = fs.readFileSync(ADS_JSON_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalAds(list) {
  ensureLocalStorage();
  fs.writeFileSync(ADS_JSON_PATH, JSON.stringify(list, null, 2) + "\n", "utf8");
}

export function safeResolve(baseDir, relPath) {
  const resolved = path.resolve(baseDir, "." + relPath);
  if (!resolved.startsWith(baseDir + path.sep) && resolved !== baseDir) {
    return null;
  }
  return resolved;
}
