import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import { getCurrentUser } from "@/lib/rbac";
import { googleConfigured, consentUrl } from "@/lib/google/oauth";

export const dynamic = "force-dynamic";

/** Starts the per-user Google OAuth consent flow (Gmail + Calendar). */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  const origin = new URL(req.url).origin;
  if (!user) return NextResponse.redirect(new URL("/login", origin));
  if (!googleConfigured()) {
    return NextResponse.redirect(new URL("/settings/integrations?error=notconfigured", origin));
  }

  const state = randomBytes(16).toString("hex");
  cookies().set("g_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https"),
    path: "/",
    maxAge: 600,
  });
  return NextResponse.redirect(consentUrl(state));
}
