// Local dev database: a real Postgres (embedded binary, no Docker) kept alive
// so Prisma, migrations and the app all work offline. Data persists in ./.pgdata.
const path = require("path");
const fs = require("fs");
const EmbeddedPostgres = require("embedded-postgres").default || require("embedded-postgres");

const DATA_DIR = path.join(process.cwd(), ".pgdata");
const PORT = Number(process.env.DEV_DB_PORT || 5433);
const DB = "core5crm";

async function main() {
  const firstRun = !fs.existsSync(DATA_DIR);
  const pg = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: "postgres",
    password: "postgres",
    port: PORT,
    persistent: true,
  });

  if (firstRun) {
    console.log("[dev-db] initialising data directory…");
    await pg.initialise();
  }
  await pg.start();
  try {
    await pg.createDatabase(DB);
    console.log(`[dev-db] created database "${DB}"`);
  } catch {
    console.log(`[dev-db] database "${DB}" already exists`);
  }

  const url = `postgresql://postgres:postgres@localhost:${PORT}/${DB}?schema=public`;
  console.log(`[dev-db] READY ${url}`);

  const shutdown = async () => {
    console.log("\n[dev-db] stopping…");
    try { await pg.stop(); } catch {}
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  // keep alive
  setInterval(() => {}, 1 << 30);
}

main().catch((e) => {
  console.error("[dev-db] failed:", e);
  process.exit(1);
});
