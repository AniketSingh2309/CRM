import { google } from "googleapis";
import { GOOGLE_SCOPES } from "@/lib/google/scopes";

/** Whether Google OAuth credentials are configured in the environment. */
export function googleConfigured(): boolean {
  return !!process.env.AUTH_GOOGLE_ID && !!process.env.AUTH_GOOGLE_SECRET;
}

/** The redirect URI that must be registered in the Google Cloud console. */
export function googleRedirectUri(): string {
  const base = (process.env.AUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}/api/google/callback`;
}

/** OAuth2 client wired with our credentials + redirect URI (for connect/callback). */
export function connectClient() {
  return new google.auth.OAuth2(
    process.env.AUTH_GOOGLE_ID,
    process.env.AUTH_GOOGLE_SECRET,
    googleRedirectUri()
  );
}

/** Consent screen URL — offline + prompt=consent so a refresh token is always returned. */
export function consentUrl(state: string): string {
  return connectClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: true,
    scope: GOOGLE_SCOPES,
    state,
  });
}
