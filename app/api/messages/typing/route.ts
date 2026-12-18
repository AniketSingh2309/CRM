import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { setTyping } from "@/lib/server/typing";

export const dynamic = "force-dynamic";

/** The caller signals they are typing a message to <to>.
 *   POST /api/messages/typing?to=<userId> */
export async function POST(req: Request) {
  const session = await auth();
  const me = session?.user?.id;
  if (!me) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const to = new URL(req.url).searchParams.get("to");
  if (!to || to === me) return NextResponse.json({ ok: false }, { status: 400 });

  await setTyping(me, to);
  return NextResponse.json({ ok: true });
}
