import { prisma } from "@/lib/db";

export async function getStagesLite() {
  return prisma.stage.findMany({ orderBy: { sequence: "asc" }, select: { id: true, name: true } });
}

export async function getSalespeople() {
  return prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, email: true } });
}

export async function getSavedFilters(userId: string) {
  return prisma.savedFilter.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, domain: true },
  });
}

export async function getTagsLite() {
  return prisma.tag.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, color: true } });
}
