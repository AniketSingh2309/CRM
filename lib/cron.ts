import { NextRequest, NextResponse } from "next/server";

/** Validate the cron secret from header or query. */
export function authorizeCron(req: NextRequest): NextResponse | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET not set" }, { status: 500 });

  const header = req.headers.get("authorization");
  const bearer = header?.replace("Bearer ", "");
  const q = req.nextUrl.searchParams.get("secret");

  if (bearer !== secret && q !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}
