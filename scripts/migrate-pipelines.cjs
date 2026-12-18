// One-time backfill: ensure a shared Default pipeline exists and every existing
// stage belongs to it. Safe to run multiple times.
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  let def = await prisma.pipeline.findFirst({ where: { isDefault: true } });
  if (!def) {
    def = await prisma.pipeline.create({
      data: { name: "Sales Pipeline", isDefault: true, ownerId: null, sequence: 0 },
    });
    console.log(`[pipelines] created default pipeline ${def.id}`);
  } else {
    console.log(`[pipelines] default pipeline already exists ${def.id}`);
  }

  const res = await prisma.stage.updateMany({
    where: { pipelineId: null },
    data: { pipelineId: def.id },
  });
  console.log(`[pipelines] attached ${res.count} stage(s) to the default pipeline`);
}

main()
  .catch((e) => {
    console.error("[pipelines] failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
