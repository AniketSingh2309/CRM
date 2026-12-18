import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/rbac";
import { getAttachment } from "@/lib/google/gmail";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: { messageId: string; attachmentId: string } }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const filename = req.nextUrl.searchParams.get("filename") || "attachment";
  try {
    const buf = await getAttachment(user.id, params.messageId, params.attachmentId);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${filename.replace(/"/g, "")}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not fetch attachment" }, { status: 502 });
  }
}
