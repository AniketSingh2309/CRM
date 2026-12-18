import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";

export type TrackedValue = {
  field: string;
  label: string;
  oldValue: string | null;
  newValue: string | null;
};

/** Human labels for tracked fields (rendered like Odoo). */
export const TRACKED_LABELS: Record<string, string> = {
  stageId: "Stage",
  salespersonId: "Salesperson",
  priority: "Priority",
  expectedRevenue: "Expected Revenue",
  calledOn: "Called On",
  meetingOn: "Meeting On",
};

/**
 * Compare old vs new lead values for the tracked fields and return the diffs.
 * `resolve` turns an id (stage/user) into a display label.
 */
export async function diffTrackedFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>
): Promise<TrackedValue[]> {
  const out: TrackedValue[] = [];

  const stageIds = new Set<string>();
  const userIds = new Set<string>();
  for (const key of ["stageId"]) {
    if (before[key]) stageIds.add(before[key] as string);
    if (after[key]) stageIds.add(after[key] as string);
  }
  for (const key of ["salespersonId"]) {
    if (before[key]) userIds.add(before[key] as string);
    if (after[key]) userIds.add(after[key] as string);
  }

  const [stages, users] = await Promise.all([
    stageIds.size
      ? prisma.stage.findMany({ where: { id: { in: [...stageIds] } }, select: { id: true, name: true } })
      : Promise.resolve([]),
    userIds.size
      ? prisma.user.findMany({ where: { id: { in: [...userIds] } }, select: { id: true, name: true, email: true } })
      : Promise.resolve([]),
  ]);
  const stageName = (id?: unknown) => stages.find((s) => s.id === id)?.name ?? null;
  const userName = (id?: unknown) => {
    const u = users.find((x) => x.id === id);
    return u ? u.name || u.email : null;
  };

  const fmt = (field: string, v: unknown): string | null => {
    if (v === null || v === undefined || v === "") return null;
    switch (field) {
      case "stageId":
        return stageName(v);
      case "salespersonId":
        return userName(v);
      case "priority":
        return "★".repeat(Number(v)) || "0";
      case "expectedRevenue":
        return `₹${Number(v).toLocaleString("en-IN")}`;
      case "calledOn":
      case "meetingOn":
        return new Date(v as string).toISOString();
      default:
        return String(v);
    }
  };

  for (const field of Object.keys(TRACKED_LABELS)) {
    const a = before[field];
    const b = after[field];
    const sameRef =
      a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;
    if (sameRef) continue;
    // normalize numbers / decimals
    if (field === "expectedRevenue" && Number(a) === Number(b)) continue;
    if ((field === "calledOn" || field === "meetingOn")) {
      const at = a ? new Date(a as string).getTime() : null;
      const bt = b ? new Date(b as string).getTime() : null;
      if (at === bt) continue;
    }
    out.push({
      field,
      label: TRACKED_LABELS[field],
      oldValue: fmt(field, a),
      newValue: fmt(field, b),
    });
  }
  return out;
}

/** Writes a SYSTEM chatter message recording tracked changes. */
export async function postTracking(
  leadId: string,
  authorId: string | null,
  changes: TrackedValue[],
  tx?: Prisma.TransactionClient
): Promise<void> {
  if (!changes.length) return;
  const client = tx ?? prisma;
  await client.message.create({
    data: {
      leadId,
      authorId,
      type: "SYSTEM",
      body: "",
      trackingValues: changes as unknown as Prisma.InputJsonValue,
    },
  });
}
