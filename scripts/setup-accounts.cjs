/**
 * Create (or update) the Core5 CRM accounts, teams and the "Transferred" tag.
 * Idempotent — safe to run repeatedly, locally or after a deploy:
 *
 *   DATABASE_URL="postgresql://...neon..." node scripts/setup-accounts.cjs
 *
 * Set CRM_PASSWORD to override the default password used for NEW accounts.
 * Existing accounts keep whatever password they currently have (so a password
 * a user changed in the app is never reset by re-running this script).
 *
 * Role hierarchy & visibility:
 *   CEO       — sees everything, combined analytics across all offices
 *   COO       — sees only their own office (Mumbai Office)
 *   ADMIN     — sees everything + settings/configuration
 *   MANAGER   — sees only their own team
 *   TEAM_LEAD — sees all teams (read-only)
 *   TEAM      — sees only their own leads
 */
const { PrismaClient } = require("@prisma/client");
const { scryptSync, randomBytes } = require("crypto");

function hash(pw) {
  const s = randomBytes(16);
  const h = scryptSync(pw, s, 64);
  return "scrypt:" + s.toString("hex") + ":" + h.toString("hex");
}

(async () => {
  const prisma = new PrismaClient();
  const password = process.env.CRM_PASSWORD || "Core5@2022";

  // --- Teams / offices ---------------------------------------------------
  // One-time rename of the earlier team names (safe to run repeatedly).
  await prisma.team.updateMany({ where: { name: "Mumbai" }, data: { name: "Mumbai Office" } });
  await prisma.team.updateMany({ where: { name: "Head Office" }, data: { name: "Lucknow Office" } });

  const teams = [
    { name: "Mumbai Office", color: 4 },  // overseen by the COO
    { name: "Lucknow Office", color: 7 }, // Vaishnavi + Samridhi (COO does NOT see)
  ];
  const teamByName = {};
  for (const t of teams) {
    const team = await prisma.team.upsert({
      where: { name: t.name },
      update: { color: t.color },
      create: t,
    });
    teamByName[t.name] = team.id;
    console.log("office ready:", team.name);
  }

  // --- Accounts ----------------------------------------------------------
  // teamName: null => belongs to no team (CEO / company-wide).
  const accounts = [
    { email: "devendra.singh@core5.co.in", name: "Devendra Singh", role: "CEO", color: 9, teamName: null },
    { email: "umashankar.raul@core5.co.in", name: "Umashankar Raul", role: "COO", color: 4, teamName: "Mumbai Office" },
    { email: "vaishnavi.katiyar@core5.co.in", name: "Vaishnavi Katiyar", role: "MANAGER", color: 7, teamName: "Lucknow Office" },
    { email: "samridhi.gupta@core5.co.in", name: "Samridhi Gupta", role: "TEAM", color: 2, teamName: "Lucknow Office" },
  ];

  for (const a of accounts) {
    const teamId = a.teamName ? teamByName[a.teamName] : null;
    const existing = await prisma.user.findUnique({ where: { email: a.email }, select: { id: true, passwordHash: true } });
    if (existing) {
      await prisma.user.update({
        where: { email: a.email },
        data: {
          name: a.name,
          role: a.role,
          color: a.color,
          teamId,
          // only set a password if the account somehow has none
          ...(existing.passwordHash ? {} : { passwordHash: hash(password) }),
        },
      });
    } else {
      await prisma.user.create({
        data: { email: a.email, name: a.name, role: a.role, color: a.color, teamId, passwordHash: hash(password) },
      });
    }
    console.log("account ready:", a.name, "(" + a.role + (a.teamName ? " · " + a.teamName : "") + ")");
  }

  // --- Transferred tag ---------------------------------------------------
  const tag = await prisma.tag.findFirst({ where: { name: "Transferred" } });
  if (!tag) await prisma.tag.create({ data: { name: "Transferred", color: 1 } });
  console.log("Transferred tag ready. Default new-account password:", password);

  process.exit(0);
})().catch((e) => {
  console.error("FAILED:", e.message);
  process.exit(1);
});
