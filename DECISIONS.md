# Engineering Decisions — Core5 CRM

Sensible decisions made during the build, per the spec's instruction to decide and keep going.

## Stack
- **Next.js 14.2 (App Router) + React 18**, not Next 15/React 19 — the whole UI ecosystem we use (FullCalendar, tiptap, @dnd-kit, Recharts) is rock-solid on React 18; avoids peer-dep churn. Module-ready for an upgrade later.
- **TypeScript strict**. Path alias `@/*` → repo root.
- **Tailwind** with Odoo design tokens in `tailwind.config.ts` + CSS variables in `app/globals.css`. Reusable component classes (`o-btn`, `o-input`, `o-card`, `o-statusbar`, …).
- **Radix primitives** (dialog, dropdown, popover) restyled to look like Odoo — instead of pulling the whole shadcn CLI.
- **Neon Postgres** chosen as the default provider (pooled URL for the app, direct for migrations). Supabase works too — only `DATABASE_URL` matters.

## Auth
- **NextAuth v5 (Auth.js)** with the **Prisma adapter** for user/account persistence, but **JWT sessions** (not database sessions). Reason: middleware runs on the edge and can't use Prisma; JWT lets `middleware.ts` gate routes with an edge-safe config (`lib/auth.config.ts`), while the full node-side config (`lib/auth.ts`) handles the adapter, token capture and role.
- Allowlist enforced in the `signIn` callback via `ALLOWED_EMAILS`. New allowlisted users are created as **ADMIN** (both current users are admins). Role lives behind `lib/rbac.ts#can()` so it's easy to extend.
- Google **refresh token** is captured in `events.signIn` and stored **AES-256-GCM encrypted** (`lib/crypto.ts`) in `User.googleRefreshTokenEnc`. `access_type=offline` + `prompt=consent` so we always receive it.

## Google
- `lib/google/auth.ts#getAuthedClient` refreshes access tokens automatically and flips `needsReconnect` on `invalid_grant`.
- **Writes happen even if Google fails**: the CRM row is created first, then the Google call; failures are queued in `SyncQueue` with exponential backoff (`lib/sync/queue.ts`) and surfaced as a warning toast.
- **Calendar**: events created on the organizer's primary calendar with `conferenceDataVersion=1` + `hangoutsMeet` for Meet links, `sendUpdates=all`. Two-way sync uses `events.list` + per-user `syncToken`.
- **Gmail**: send via RFC 2822 + base64url; inbound sync via `history.list` from `gmailHistoryId`, falling back to `messages.list?q=newer_than:2d`; messages matched to leads by participant email or known `threadId`; deduped by `gmailMessageId`.
- **All timestamps stored UTC**, rendered in **Asia/Kolkata** via `lib/ist.ts`.

## Data / fields
- Added `Lead.description` (rich text) for the "Internal Notes" notebook tab (the spec listed the tab but no field).
- `lead.meetingOn` is recomputed from the next upcoming `PLANNED` meeting; editing it directly creates a Meeting (`setMeetingOn`).
- Field **tracking** (`lib/tracking/track.ts`) writes a `SYSTEM` chatter message with `trackingValues` for stage/salesperson/priority/expectedRevenue/calledOn/meetingOn.
- CallLog / Meeting also post a chatter `Message` (types `CALL` / `MEETING`) so the timeline is a single `Message` stream.

## Views
- `components/odoo`-style generic pieces live under `components/ui` + `components/crm`; the control panel, list and kanban are driven by a shared `SearchState` (`lib/leads/search.ts`) serialized into the URL, so every view shares filters/group-by/facets. This is the reusable base future ERP modules extend.
- Autosave on the form: debounced per-field save + explicit Save/Discard when dirty + Ctrl/Alt+S.

## Automation
- Single `runAutomations(event)` entry point (`lib/automation/engine.ts`), called from server actions and the hourly cron. Default rules seeded in `prisma/seed.ts`.

## Deploy
- Cron via `vercel.json` hitting `/api/cron/*`, protected by `CRON_SECRET` (Vercel sends it as a Bearer token automatically).

## Not done / simplified (time-boxed)
- Map (leaflet) view — left out (spec marked optional/last).
- CSV/XLSX **import** with column-mapping UI — export is implemented (list view); import mapping screen is stubbed for a follow-up.
- Attachment rendering fetches on demand through `/api/google/attachments/...`; inline images in received mail rely on sanitized HTML.
- Playwright: config + a smoke test are included; the full mocked-Google E2E flow needs a seeded test DB.
