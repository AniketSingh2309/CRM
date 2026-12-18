import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

// Edge-safe auth instance (no Prisma adapter). Route protection lives in the
// `authorized` callback of authConfig.
export const { auth: middleware } = NextAuth(authConfig);

export default middleware((req) => {
  const { pathname } = req.nextUrl;
  if (pathname === "/") {
    const url = new URL("/crm/pipeline", req.nextUrl.origin);
    return Response.redirect(url);
  }
  if (req.auth && pathname === "/login") {
    return Response.redirect(new URL("/crm/pipeline", req.nextUrl.origin));
  }
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
