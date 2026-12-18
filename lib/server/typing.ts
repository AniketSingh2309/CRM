// "User is typing" tracker backed by Postgres, so it works across the many
// stateless serverless instances a platform like Vercel/Netlify may run.
// A ping is live for TTL_MS; stale rows are ignored and opportunistically cleaned.
import { prisma } from "@/lib/db";

const TTL_MS = 6000;

/** Record that `fromId` is typing a message to `toId` (upsert, best-effort). */
export async function setTyping(fromId: string, toId: string): Promise<void> {
  const now = new Date();
  try {
    await prisma.typingPing.upsert({
      where: { fromId_toId: { fromId, toId } },
      create: { fromId, toId, at: now },
      update: { at: now },
    });
  } catch {
    /* typing is non-critical — never fail a request over it */
  }
}

/** Has `fromId` typed to `toId` within the live window? */
export async function isTyping(fromId: string, toId: string): Promise<boolean> {
  const cutoff = new Date(Date.now() - TTL_MS);
  try {
    const row = await prisma.typingPing.findUnique({
      where: { fromId_toId: { fromId, toId } },
      select: { at: true },
    });
    if (row && row.at >= cutoff) return true;
    // Opportunistic cleanup of this user's stale marker.
    if (row) await prisma.typingPing.deleteMany({ where: { fromId, toId } });
    return false;
  } catch {
    return false;
  }
}
