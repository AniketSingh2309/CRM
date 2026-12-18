import { PrismaClient, InstitutionType, CallOutcome, ActivityType } from "@prisma/client";
import { addDays, subDays } from "date-fns";

const prisma = new PrismaClient();

const STAGES = [
  { name: "New", sequence: 1, isWon: false, isFolded: false, requirements: "Freshly captured leads awaiting first contact." },
  { name: "Contacted", sequence: 2, requirements: "Reached out at least once." },
  { name: "Qualified", sequence: 3, requirements: "Budget, authority, need and timeline confirmed." },
  { name: "Meeting Scheduled", sequence: 4, requirements: "A demo or meeting is on the calendar." },
  { name: "Proposal Sent", sequence: 5, requirements: "Commercial proposal shared with the institution." },
  { name: "Won", sequence: 6, isWon: true, isFolded: false, requirements: "Deal closed and signed." },
  { name: "Lost", sequence: 7, isWon: false, isFolded: true, requirements: "Opportunity lost — see lost reason." },
];

const TAGS = [
  { name: "CBSE", color: 4 },
  { name: "ICSE", color: 7 },
  { name: "State Board", color: 2 },
  { name: "Engineering", color: 8 },
  { name: "Management", color: 11 },
  { name: "Medical", color: 1 },
  { name: "Private", color: 10 },
  { name: "Government", color: 5 },
];

const INSTITUTIONS: {
  name: string;
  inst: string;
  type: InstitutionType;
  city: string;
  area: string;
  contact: string;
  designation: string;
  tags: string[];
  rev: number;
}[] = [
  { name: "St. Xavier's – LMS rollout", inst: "St. Xavier's High School", type: "SCHOOL", city: "Mumbai", area: "Fort", contact: "Fr. Thomas D'Souza", designation: "Principal", tags: ["ICSE", "Private"], rev: 450000 },
  { name: "Fergusson College – ERP", inst: "Fergusson College", type: "COLLEGE", city: "Pune", area: "Shivajinagar", contact: "Dr. Meera Kulkarni", designation: "Vice Principal", tags: ["State Board", "Government"], rev: 1200000 },
  { name: "Podar International – Smart classes", inst: "Podar International School", type: "SCHOOL", city: "Mumbai", area: "Santacruz", contact: "Anita Rao", designation: "Admin Head", tags: ["CBSE", "Private"], rev: 680000 },
  { name: "Symbiosis – Admission portal", inst: "Symbiosis Institute", type: "UNIVERSITY", city: "Pune", area: "Viman Nagar", contact: "Rohit Deshmukh", designation: "Registrar", tags: ["Management"], rev: 2200000 },
  { name: "DY Patil – Campus Wi-Fi + LMS", inst: "DY Patil Medical College", type: "COLLEGE", city: "Pune", area: "Pimpri", contact: "Dr. Sanjay Patil", designation: "Dean", tags: ["Medical", "Private"], rev: 1850000 },
  { name: "Ryan International – Fee module", inst: "Ryan International School", type: "SCHOOL", city: "Mumbai", area: "Malad", contact: "Priya Nair", designation: "Finance Head", tags: ["CBSE", "Private"], rev: 390000 },
  { name: "COEP – Alumni CRM", inst: "College of Engineering Pune", type: "COLLEGE", city: "Pune", area: "Shivajinagar", contact: "Prof. Amit Joshi", designation: "HOD", tags: ["Engineering", "Government"], rev: 760000 },
  { name: "Bombay Scottish – Parent app", inst: "Bombay Scottish School", type: "SCHOOL", city: "Mumbai", area: "Mahim", contact: "Grace Fernandes", designation: "Vice Principal", tags: ["ICSE", "Private"], rev: 520000 },
  { name: "MIT WPU – Exam automation", inst: "MIT World Peace University", type: "UNIVERSITY", city: "Pune", area: "Kothrud", contact: "Dr. Nikhil Rao", designation: "Director", tags: ["Engineering", "Management"], rev: 2750000 },
  { name: "Vibgyor – Transport tracking", inst: "Vibgyor High", type: "SCHOOL", city: "Mumbai", area: "Goregaon", contact: "Sunil Mehta", designation: "Operations Head", tags: ["CBSE", "Private"], rev: 430000 },
  { name: "Wadia College – Library system", inst: "Wadia College", type: "COLLEGE", city: "Pune", area: "Pune Camp", contact: "Dr. Shalini Rane", designation: "Librarian", tags: ["State Board"], rev: 310000 },
  { name: "Jamnabai Narsee – Smart board", inst: "Jamnabai Narsee School", type: "SCHOOL", city: "Mumbai", area: "Vile Parle", contact: "Kavita Shah", designation: "Principal", tags: ["ICSE", "Private"], rev: 890000 },
  { name: "Bharati Vidyapeeth – Hostel mgmt", inst: "Bharati Vidyapeeth", type: "UNIVERSITY", city: "Pune", area: "Katraj", contact: "Dr. Ramesh Gaikwad", designation: "Admin Director", tags: ["Medical", "Private"], rev: 1400000 },
  { name: "Cathedral & John Connon – LMS", inst: "Cathedral & John Connon School", type: "SCHOOL", city: "Mumbai", area: "Fort", contact: "Daniel Pereira", designation: "Headmaster", tags: ["ICSE", "Private"], rev: 980000 },
  { name: "Modern College – Attendance", inst: "Modern College", type: "COLLEGE", city: "Pune", area: "Shivajinagar", contact: "Prof. Sneha Kale", designation: "Coordinator", tags: ["State Board", "Government"], rev: 280000 },
  { name: "Hiranandani – Full suite", inst: "Hiranandani Foundation School", type: "SCHOOL", city: "Mumbai", area: "Powai", contact: "Reshma Iyer", designation: "Director", tags: ["CBSE", "Private"], rev: 1150000 },
  { name: "Allen Career – Coaching CRM", inst: "Allen Career Institute", type: "COACHING", city: "Pune", area: "Deccan", contact: "Vikas Agarwal", designation: "Center Head", tags: ["Medical", "Engineering"], rev: 640000 },
  { name: "SNDT – Student portal", inst: "SNDT Women's University", type: "UNIVERSITY", city: "Mumbai", area: "Churchgate", contact: "Dr. Leela Menon", designation: "Registrar", tags: ["Government"], rev: 1600000 },
  { name: "Delhi Public School – Mobile app", inst: "Delhi Public School", type: "SCHOOL", city: "Pune", area: "Nigdi", contact: "Arjun Malhotra", designation: "Principal", tags: ["CBSE", "Private"], rev: 720000 },
  { name: "Brihan Maharashtra – Accounts", inst: "Brihan Maharashtra College", type: "COLLEGE", city: "Pune", area: "Deccan", contact: "Dr. Prakash Jadhav", designation: "Accountant", tags: ["State Board", "Government"], rev: 340000 },
];

async function main() {
  console.log("Seeding Core5 CRM…");

  // Stages
  const stageRows = [];
  for (const s of STAGES) {
    const row = await prisma.stage.upsert({
      where: { id: `seed-stage-${s.sequence}` },
      update: { name: s.name, sequence: s.sequence, isWon: s.isWon ?? false, isFolded: s.isFolded ?? false, requirements: s.requirements },
      create: { id: `seed-stage-${s.sequence}`, name: s.name, sequence: s.sequence, isWon: s.isWon ?? false, isFolded: s.isFolded ?? false, requirements: s.requirements },
    });
    stageRows.push(row);
  }
  const stageByName = Object.fromEntries(stageRows.map((s) => [s.name, s]));

  // Tags
  const tagRows = [];
  for (const t of TAGS) {
    const row = await prisma.tag.upsert({
      where: { name: t.name },
      update: { color: t.color },
      create: { name: t.name, color: t.color },
    });
    tagRows.push(row);
  }
  const tagByName = Object.fromEntries(tagRows.map((t) => [t.name, t]));

  // Users from ALLOWED_EMAILS
  const emails = (process.env.ALLOWED_EMAILS || "user1@core5.co.in,user2@core5.co.in")
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);
  const userRows = [];
  for (let i = 0; i < emails.length; i++) {
    const email = emails[i];
    const name = email.split("@")[0].split(/[._-]/).map((p) => p[0].toUpperCase() + p.slice(1)).join(" ");
    const row = await prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, name, role: "ADMIN", color: i === 0 ? 5 : 7 },
    });
    userRows.push(row);
  }
  console.log(`Users: ${userRows.map((u) => u.email).join(", ")}`);

  // Automation rules (default set)
  const rules = [
    {
      id: "rule-on-create",
      name: "On create → Intro call today",
      trigger: "ON_CREATE" as const,
      condition: {},
      actions: [{ kind: "CREATE_ACTIVITY", activityType: "CALL", summary: "Intro call", dueInDays: 0, assignTo: "SALESPERSON" }],
      sequence: 1,
    },
    {
      id: "rule-meeting-scheduled",
      name: "Stage → Meeting Scheduled → Schedule meeting activity",
      trigger: "ON_STAGE_CHANGE" as const,
      condition: { toStageId: stageByName["Meeting Scheduled"].id },
      actions: [{ kind: "CREATE_ACTIVITY", activityType: "MEETING", summary: "Schedule meeting", dueInDays: 1, assignTo: "SALESPERSON" }],
      sequence: 2,
    },
    {
      id: "rule-proposal-sent",
      name: "Stage → Proposal Sent → Follow up in 3 days",
      trigger: "ON_STAGE_CHANGE" as const,
      condition: { toStageId: stageByName["Proposal Sent"].id },
      actions: [{ kind: "CREATE_ACTIVITY", activityType: "FOLLOW_UP", summary: "Follow up on proposal", dueInDays: 3, assignTo: "SALESPERSON" }],
      sequence: 3,
    },
    {
      id: "rule-inactivity",
      name: "No activity for 7 days → Re-engage lead",
      trigger: "ON_INACTIVITY_DAYS" as const,
      condition: { days: 7 },
      actions: [{ kind: "CREATE_ACTIVITY", activityType: "TODO", summary: "Re-engage lead", dueInDays: 0, assignTo: "SALESPERSON" }],
      sequence: 4,
    },
  ];
  for (const r of rules) {
    await prisma.automationRule.upsert({
      where: { id: r.id },
      update: { name: r.name, trigger: r.trigger, condition: r.condition, actions: r.actions, sequence: r.sequence },
      create: { id: r.id, name: r.name, trigger: r.trigger, condition: r.condition, actions: r.actions, sequence: r.sequence },
    });
  }

  // Email templates
  await prisma.emailTemplate.upsert({
    where: { id: "tpl-intro" },
    update: {},
    create: {
      id: "tpl-intro",
      name: "Introduction",
      subject: "Core5 — digital solutions for {{lead.institutionName}}",
      bodyHtml:
        "<p>Dear {{lead.contactName}},</p><p>Thank you for your interest. We would love to show {{lead.institutionName}} how Core5 can help.</p><p>Best regards,<br/>Core5 Team</p>",
    },
  });
  await prisma.emailTemplate.upsert({
    where: { id: "tpl-proposal" },
    update: {},
    create: {
      id: "tpl-proposal",
      name: "Proposal follow-up",
      subject: "Following up on our proposal — {{lead.institutionName}}",
      bodyHtml:
        "<p>Hi {{lead.contactName}},</p><p>Just checking in on the proposal we shared. Happy to walk you through it.</p><p>Regards,<br/>Core5 Team</p>",
    },
  });

  if (process.env.SEED_DEMO !== "true") {
    console.log("SEED_DEMO != true → skipping demo leads.");
    return;
  }

  // Wipe existing demo leads for idempotency
  await prisma.lead.deleteMany({ where: { id: { startsWith: "demo-" } } });

  const stageOrder = ["New", "Contacted", "Qualified", "Meeting Scheduled", "Proposal Sent", "Won", "Lost"];
  const sources = ["Cold call", "Referral", "Website", "Event"];

  for (let i = 0; i < INSTITUTIONS.length; i++) {
    const it = INSTITUTIONS[i];
    const stageName = stageOrder[i % stageOrder.length];
    const stage = stageByName[stageName];
    const salesperson = userRows[i % userRows.length];
    const probability = { New: 10, Contacted: 25, Qualified: 45, "Meeting Scheduled": 60, "Proposal Sent": 75, Won: 100, Lost: 0 }[stageName] ?? 20;

    const lead = await prisma.lead.create({
      data: {
        id: `demo-${i + 1}`,
        name: it.name,
        institutionName: it.inst,
        institutionType: it.type,
        contactName: it.contact,
        designation: it.designation,
        email: `${it.contact.split(" ").pop()?.toLowerCase()}@${it.inst.toLowerCase().replace(/[^a-z]/g, "").slice(0, 12)}.edu.in`,
        phone: `+91 22 ${1000 + i}${2000 + i}`,
        mobile: `+91 9${(800000000 + i * 111111).toString().slice(0, 9)}`,
        website: `https://www.${it.inst.toLowerCase().replace(/[^a-z]/g, "").slice(0, 14)}.edu.in`,
        city: it.city,
        area: it.area,
        state: it.city === "Mumbai" || it.city === "Pune" ? "Maharashtra" : "Maharashtra",
        pincode: it.city === "Mumbai" ? "400001" : "411001",
        country: "India",
        stageId: stage.id,
        priority: i % 4,
        expectedRevenue: it.rev,
        probability,
        salespersonId: salesperson.id,
        source: sources[i % sources.length],
        color: i % 3 === 0 ? (i % 11) + 1 : 0,
        active: stageName !== "Lost",
        wonAt: stageName === "Won" ? subDays(new Date(), 3) : null,
        lostAt: stageName === "Lost" ? subDays(new Date(), 2) : null,
        lostReason: stageName === "Lost" ? "Budget not approved this cycle" : null,
        calledOn: i % 2 === 0 ? subDays(new Date(), (i % 5) + 1) : null,
        calledById: i % 2 === 0 ? salesperson.id : null,
        lastActivityAt: subDays(new Date(), i % 9),
        tags: { connect: it.tags.map((t) => ({ id: tagByName[t].id })) },
      },
    });

    // a note
    await prisma.message.create({
      data: {
        leadId: lead.id,
        authorId: salesperson.id,
        type: "NOTE",
        body: `<p>Initial contact with <b>${it.contact}</b> (${it.designation}). Interested in ${it.name.split("–")[1]?.trim() || "our solution"}.</p>`,
      },
    });

    // a call log for even indices
    if (i % 2 === 0) {
      await prisma.callLog.create({
        data: {
          leadId: lead.id,
          calledById: salesperson.id,
          calledAt: subDays(new Date(), (i % 5) + 1),
          durationMin: 5 + (i % 15),
          outcome: [CallOutcome.CONNECTED, CallOutcome.NO_ANSWER, CallOutcome.CALLBACK][i % 3],
          summary: "Discussed requirements and next steps.",
        },
      });
    }

    // an activity (varied due dates -> overdue/today/planned)
    const offset = (i % 3) - 1; // -1 overdue, 0 today, +1 planned
    if (stageName !== "Won" && stageName !== "Lost") {
      await prisma.activity.create({
        data: {
          leadId: lead.id,
          type: [ActivityType.CALL, ActivityType.EMAIL, ActivityType.MEETING, ActivityType.TODO][i % 4],
          summary: ["Follow-up call", "Send brochure", "Schedule demo", "Prepare quote"][i % 4],
          dueDate: addDays(new Date(), offset),
          assignedToId: salesperson.id,
        },
      });
    }

    // upcoming meeting for Meeting Scheduled stage
    if (stageName === "Meeting Scheduled") {
      const start = addDays(new Date(), 2);
      start.setHours(10, 30, 0, 0);
      const end = new Date(start.getTime() + 45 * 60000);
      await prisma.meeting.create({
        data: {
          leadId: lead.id,
          organizerId: salesperson.id,
          title: `Meeting – ${it.inst}`,
          start,
          end,
          attendees: [lead.email!, salesperson.email],
          status: "PLANNED",
        },
      });
      await prisma.lead.update({ where: { id: lead.id }, data: { meetingOn: start } });
    }

    // followers
    await prisma.follower.create({ data: { leadId: lead.id, userId: salesperson.id } });
  }

  console.log(`Seeded ${INSTITUTIONS.length} demo leads.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
