/**
 * Server-side HMAC-SHA256 session authentication helpers for Khulna Mail Admin.
 */
import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "km_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function getAuthSecret() {
  return (
    process.env.AUTH_SECRET ||
    `${process.env.ADMIN_EMAIL || "admin@gmail.com"}:${process.env.ADMIN_PASSWORD || "Khulna@Mail2027"}:km_fallback_secret`
  );
}

function getExpectedCredentials() {
  return {
    email: String(process.env.ADMIN_EMAIL || "admin@gmail.com").trim().toLowerCase(),
    password: String(process.env.ADMIN_PASSWORD || "Khulna@Mail2027"),
  };
}

function safeEqualText(a, b) {
  const hashA = crypto.createHash("sha256").update(String(a || "")).digest();
  const hashB = crypto.createHash("sha256").update(String(b || "")).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyAdminCredentials(email, password) {
  const expected = getExpectedCredentials();
  const normEmail = String(email || "").trim().toLowerCase();
  const rawPass = String(password || "");
  if (!normEmail || !rawPass) return false;
  return safeEqualText(normEmail, expected.email) && safeEqualText(rawPass, expected.password);
}

export function createSessionToken(email) {
  const payload = {
    email: String(email || "").trim().toLowerCase(),
    role: "admin",
    exp: Date.now() + SESSION_MAX_AGE * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed || !parsed.email || !parsed.exp || parsed.exp <= Date.now()) {
      return null;
    }
    return {
      email: parsed.email,
      role: parsed.role || "admin",
    };
  } catch {
    return null;
  }
}

export async function getServerSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getRequestSession(request) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function isSecureRequest(request) {
  const proto = request.headers.get("x-forwarded-proto");
  if (proto) {
    return proto.split(",")[0].trim().toLowerCase() === "https";
  }
  return Boolean(request.url && request.url.startsWith("https://"));
}
