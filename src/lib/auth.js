/**
 * NextAuth.js Credentials authentication helpers for KHULNA 360degree Admin.
 */
import crypto from "crypto";
import { getServerSession as getNextAuthServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function getExpectedCredentials() {
  return {
    email: String(process.env.ADMIN_EMAIL || "admin@gmail.com").trim().toLowerCase(),
    password: String(process.env.ADMIN_PASSWORD || "Khulna360degree @2027"),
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

export const authOptions = {
  secret: process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET,
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE,
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Admin Login",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email;
        const password = credentials?.password;
        if (!verifyAdminCredentials(email, password)) {
          return null;
        }
        const normEmail = String(email || "").trim().toLowerCase();
        return {
          id: "admin",
          email: normEmail,
          name: "Khulna 360degree Admin",
          role: "admin",
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.email = user.email;
        token.role = user.role || "admin";
      }
      return token;
    },
    async session({ session, token }) {
      if (token?.email) {
        session.user = {
          ...(session.user || {}),
          email: token.email,
          role: token.role || "admin",
        };
      }
      return session;
    },
  },
};

export async function getServerSession() {
  const session = await getNextAuthServerSession(authOptions);
  if (!session?.user?.email) {
    return null;
  }
  return {
    email: session.user.email,
    role: session.user.role || "admin",
  };
}

export async function getRequestSession() {
  return getServerSession();
}
