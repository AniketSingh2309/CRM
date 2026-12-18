import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import { isAllowed } from "@/lib/allowlist";
import { SCOPE_STRING } from "@/lib/google/scopes";

/**
 * Edge-safe config (no Prisma, no adapter). Shared by middleware and the full
 * node-side auth in lib/auth.ts.
 */
export const authConfig = {
  trustHost: true,
  pages: { signIn: "/login", error: "/login" },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      authorization: {
        params: {
          scope: SCOPE_STRING,
          access_type: "offline",
          prompt: "consent",
          include_granted_scopes: "true",
        },
      },
      allowDangerousEmailAccountLinking: true,
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      // Username/password accounts are validated against the DB in `authorize`,
      // so any existing CRM user may sign in. The email allowlist only guards
      // Google sign-in (arbitrary Google accounts).
      if (account?.provider === "password") return true;
      return isAllowed(user.email);
    },
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const isPublic =
        pathname.startsWith("/login") ||
        pathname.startsWith("/api/auth") ||
        pathname.startsWith("/api/cron");
      if (isPublic) return true;
      return !!auth?.user;
    },
  },
} satisfies NextAuthConfig;
