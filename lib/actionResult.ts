import { AuthError, ForbiddenError } from "@/lib/rbac";
import { GoogleNotConnectedError } from "@/lib/google/auth";
import { ZodError } from "zod";

export type ActionResult<T = unknown> =
  | { ok: true; data?: T; warning?: string }
  | { ok: false; error: string; code?: string };

/** Wrap a server action body; normalizes known errors into a result. */
export async function run<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof AuthError) return { ok: false, error: "Please sign in again.", code: "AUTH" };
    if (err instanceof ForbiddenError) return { ok: false, error: err.message, code: "FORBIDDEN" };
    if (err instanceof GoogleNotConnectedError)
      return { ok: false, error: "Google is not connected. Reconnect in Settings → My Integrations.", code: "GOOGLE" };
    if (err instanceof ZodError)
      return { ok: false, error: err.errors.map((e) => e.message).join(", "), code: "VALIDATION" };
    console.error("Action error:", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
