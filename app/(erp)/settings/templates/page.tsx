import { prisma } from "@/lib/db";
import { TemplatesClient } from "@/components/settings/TemplatesClient";

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  const templates = await prisma.emailTemplate.findMany({ orderBy: { name: "asc" } });
  return <TemplatesClient templates={templates.map((t) => ({ id: t.id, name: t.name, subject: t.subject, bodyHtml: t.bodyHtml }))} />;
}
