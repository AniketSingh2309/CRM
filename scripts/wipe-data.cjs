// DESTRUCTIVE: deletes all CRM data, keeping ONLY the user login accounts
// (User rows + their Auth.js Account/Session/VerificationToken records and the
// users' own Google-connection fields). Everything else is removed:
// leads and all attached records, chats, teams, pipelines/stages, tags,
// templates, automation rules, saved filters, sync jobs.
//
// Run with the server stopped or running (pure data deletion). One-shot.
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  // Snapshot what we keep, for the report.
  const usersBefore = await prisma.user.count();
  const leadsBefore = await prisma.lead.count();

  // Delete children first, then parents. Many are cascade-covered by Lead /
  // ChatGroup, but we delete explicitly so the counts are visible and the
  // order never depends on cascade config.
  const steps = [
    ["Follower", () => prisma.follower.deleteMany({})],
    ["Message (lead notes/emails)", () => prisma.message.deleteMany({})],
    ["Activity", () => prisma.activity.deleteMany({})],
    ["Meeting", () => prisma.meeting.deleteMany({})],
    ["CallLog", () => prisma.callLog.deleteMany({})],
    ["Lead", () => prisma.lead.deleteMany({})],

    ["GroupMessage", () => prisma.groupMessage.deleteMany({})],
    ["ChatGroupMember", () => prisma.chatGroupMember.deleteMany({})],
    ["ChatGroup", () => prisma.chatGroup.deleteMany({})],
    ["DirectMessage", () => prisma.directMessage.deleteMany({})],
    ["TypingPing", () => prisma.typingPing.deleteMany({})],

    ["SavedFilter", () => prisma.savedFilter.deleteMany({})],
    ["SyncQueue", () => prisma.syncQueue.deleteMany({})],

    ["Stage", () => prisma.stage.deleteMany({})],
    ["Pipeline", () => prisma.pipeline.deleteMany({})],
    ["Tag", () => prisma.tag.deleteMany({})],
    ["AutomationRule", () => prisma.automationRule.deleteMany({})],
    ["EmailTemplate", () => prisma.emailTemplate.deleteMany({})],

    // Team last: User.teamId is SetNull on delete, so this clears every user's
    // team assignment automatically while keeping the user accounts.
    ["Team", () => prisma.team.deleteMany({})],
  ];

  for (const [label, run] of steps) {
    const res = await run();
    console.log(`[wipe] ${label}: deleted ${res.count}`);
  }

  const usersAfter = await prisma.user.count();
  const leadsAfter = await prisma.lead.count();
  console.log(
    `[wipe] DONE. Users kept: ${usersAfter} (was ${usersBefore}). ` +
      `Leads: ${leadsBefore} -> ${leadsAfter}.`
  );
}

main()
  .catch((e) => {
    console.error("[wipe] failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
