import { NextResponse } from "next/server";
import {
  createSessionToken,
  isSecureRequest,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE,
  verifyAdminCredentials,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!verifyAdminCredentials(email, password)) {
      return NextResponse.json(
        { error: "ইমেইল বা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।" },
        { status: 401 }
      );
    }

    const normEmail = email.toLowerCase();
    const token = createSessionToken(normEmail);
    const response = NextResponse.json({
      ok: true,
      user: { email: normEmail, role: "admin" },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureRequest(request),
      path: "/",
      maxAge: SESSION_MAX_AGE,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "লগইন প্রক্রিয়ায় সমস্যা হয়েছে।" },
      { status: 400 }
    );
  }
}
