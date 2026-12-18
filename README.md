# Core5 CRM

An internal CRM for the Core5 team — leads, a drag-and-drop pipeline, Gmail and Google Calendar/Meet, activities, automation and reporting. Built to look and behave like Odoo 17's CRM. First module of a module-ready internal ERP.

> Core5 CRM is our own product. It is not affiliated with, endorsed by, or using any trademarks of Odoo.

## Stack
Next.js 14 (App Router, TS strict) · Tailwind · Prisma + PostgreSQL · Auth.js v5 (Google) · googleapis · @dnd-kit · FullCalendar · tiptap · Recharts · TanStack Query · zod.

---

## 1. Prerequisites
- Node 18+ (tested on Node 24)
- A PostgreSQL database (Neon or Supabase free tier)
- A Google Cloud project in your Google **Workspace**

## 2. Install
```bash
npm install
cp .env.example .env   # then fill it in (a .env with generated secrets is already present)
```

## 3. Database (Neon)
1. Create a project at https://neon.tech and copy the connection string.
2. Put it in `.env` as `DATABASE_URL` (use the **pooled** string; use the direct one only if migrations hang).
3. Create the schema and seed:
```bash
npx prisma migrate dev --name init   # or: npx prisma db push
npm run db:seed                       # needs ALLOWED_EMAILS + SEED_DEMO=true
```
`db:seed` creates the 7 stages, 8 tags, your 2 users (from `ALLOWED_EMAILS`), the default automation rules, 2 email templates, and (with `SEED_DEMO=true`) 20 demo Mumbai/Pune leads.

## 4. Google Cloud setup
1. **Create a project** at https://console.cloud.google.com.
2. **Enable APIs**: APIs & Services → Library → enable **Gmail API** and **Google Calendar API**.
3. **OAuth consent screen**: set **User type = Internal** (you're on Workspace). This is important — Internal means the Gmail *restricted* scopes (`gmail.readonly`, `gmail.send`) **do not need Google verification**.
4. **Scopes**: add
   - `openid`, `email`, `profile`
   - `https://www.googleapis.com/auth/gmail.send`
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/calendar.events`
   - `https://www.googleapis.com/auth/calendar.readonly`
5. **Credentials** → Create Credentials → **OAuth client ID** → Web application.
   - **Authorized redirect URIs**:
     - `http://localhost:3000/api/auth/callback/google`
     - `https://YOUR-APP.vercel.app/api/auth/callback/google`
   - Copy the Client ID / Secret into `.env` as `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`.

## 5. Environment variables
See `.env.example`. Secrets you can generate:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # AUTH_SECRET, TOKEN_ENCRYPTION_KEY
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"       # CRON_SECRET
```
`ALLOWED_EMAILS` is a comma-separated allowlist — only these Google accounts can sign in.
`TOKEN_ENCRYPTION_KEY` must be a **32-byte base64** string (AES-256-GCM).

## 6. Run
```bash
npm run dev          # http://localhost:3000  → redirects to /crm/pipeline
```
Sign in with a Google account listed in `ALLOWED_EMAILS`. On first login the app stores your encrypted refresh token; visit **Settings → My Integrations** to confirm Gmail + Calendar are connected (and to Reconnect / Disconnect / Sync now).

## 7. Deploy to Vercel
1. Import the repo in Vercel.
2. Add every `.env` var in the Vercel project settings. Set `AUTH_URL` and `NEXT_PUBLIC_APP_URL` to your `https://YOUR-APP.vercel.app`.
3. Add the Vercel domain's redirect URI in Google Cloud (step 4.5).
4. `vercel.json` already defines the cron jobs:
   - `/api/cron/gmail-sync` every 5 min
   - `/api/cron/calendar-sync` every 10 min
   - `/api/cron/automations` hourly
   Vercel automatically sends `CRON_SECRET` as a Bearer token, which the routes verify.

Run the sync manually any time:
```bash
curl "https://YOUR-APP.vercel.app/api/cron/gmail-sync?secret=YOUR_CRON_SECRET"
```

## 8. What's where
```
app/(auth)/login              Google sign-in
app/(erp)/layout.tsx          navbar + systray shell (shared by future modules)
app/(erp)/crm/pipeline        kanban (default view)
app/(erp)/crm/leads           list view
app/(erp)/crm/leads/[id]      form view + chatter
app/(erp)/crm/calendar        FullCalendar (meetings, activities, Google busy)
app/(erp)/crm/reporting       dashboard + charts
app/(erp)/crm/activities      activity matrix
app/(erp)/settings/*          integrations, stages, tags, automation, templates, users
app/actions/*                 server actions (zod-validated, auth-guarded)
app/api/cron/*                Gmail/Calendar sync + automations (CRON_SECRET)
lib/google/*                  auth, gmail, calendar
lib/services/*                lead, call, meeting, activity, email
lib/automation/engine.ts      runAutomations(event)
lib/sync/*                    inbound Gmail, two-way calendar, retry queue
components/crm/*, components/ui/*   Odoo-style UI
prisma/schema.prisma, seed.ts
```

## 9. Scripts
| command | what |
|---|---|
| `npm run dev` | dev server |
| `npm run build` | `prisma generate` + production build |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:push` | push schema without migration history |
| `npm run db:seed` | seed stages/tags/users/rules/demo leads |
| `npm run db:studio` | Prisma Studio |
| `npm test` | Playwright smoke tests (needs the dev server running) |

## 10. Keyboard shortcuts
`Alt+C` new · `Alt+S` / `Ctrl+S` save · `Alt+J` / `Alt+K` next/prev record · `/` focus search.

## 11. Acceptance notes
- Both allowlisted users log in; any other email is rejected (`AccessDenied`).
- Dragging a kanban card changes the stage, writes the tracking message, and fires automations; dropping on **Won** shows the ribbon, dropping on **Lost** opens the Lost Reason dialog.
- Logging a call updates Called On/By and (with a follow-up date) adds a Google Calendar reminder.
- Scheduling a meeting creates a Calendar event with a working **Meet** link and invites the lead; moving it in Google updates the CRM within one sync cycle.
- Emails send from each user's own Gmail; replies sync back into the chatter.
- Every user sees all leads; each user's Google data is their own.
