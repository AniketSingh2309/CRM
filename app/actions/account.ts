"use server";

import { requireUser } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { run, type ActionResult } from "@/lib/actionResult";

export async function changePassword(current: string, next: string): Promise<ActionResult> {
  return run(async () => {
    const user = await requireUser();
    if (!next || next.length < 6) return { ok: false, error: "New password must be at least 6 characters." };
    const db = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
    if (!verifyPassword(current, db?.passwordHash)) {
      return { ok: false, error: "Current password is incorrect." };
    }
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(next) } });
    return { ok: true };
  });
}
