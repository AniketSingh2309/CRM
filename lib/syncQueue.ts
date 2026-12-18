import { prisma } from "@/lib/db";
import type { SyncJobType, Prisma } from "@prisma/client";

/** Queue a Google job for retry with exponential backoff. */
export async function enqueueSyncJob(
  userId: string | null,
  type: SyncJobType,
  payload: Prisma.InputJsonValue
) {
  return prisma.syncQueue.create({
    data: { userId, type, payload, status: "PENDING" },
  });
}

export function backoffMs(attempts: number): number {
  // 1m, 2m, 4m, 8m, 16m ...
  return Math.min(60_000 * 2 ** attempts, 60 * 60_000);
}
