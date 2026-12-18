# Deploying Core5 CRM — free, on Vercel (or Netlify)

The app is re-architected to run on a serverless host at no fixed cost:

- **App** → Vercel/Netlify (free).
- **Database** → Neon Postgres (free).
- **Attachments** → Cloudflare R2 (10 GB free). The browser uploads **directly**
  to R2 via a presigned URL, so 1 GB files never pass through a serverless
  function. Downloads are short-lived presigned URLs.
- **Typing indicator** → a Postgres row (works across serverless instances).

No always-on server to maintain.

> If no `R2_*` vars are set, the app falls back to local-disk storage — handy for
> `npm run dev`, not for production (serverless disks are ephemeral).

---

## 1. Neon (database)

1. neon.tech → new project → copy the **pooled** connection string → this is `DATABASE_URL`.

## 2. Cloudflare R2 (attachments)

1. Cloudflare dashboard → R2 → **Create bucket** (e.g. `core5-crm-files`).
2. R2 → **Manage API Tokens** → create a token with **Object Read & Write** on that
   bucket. Note the **Access Key ID**, **Secret Access Key**, and your **Account ID**.
   - `R2_ENDPOINT` = `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`
   - `R2_BUCKET` = your bucket name
3. Bucket → **Settings → CORS policy** → add (replace with your real domain):
   ```json
   [
     {
       "AllowedOrigins": ["https://YOUR-DOMAIN"],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
   (Add `http://localhost:3000` too if you ever test R2 locally.)

## 3. Deploy the app (Vercel)

1. Push this repo to GitHub.
2. vercel.com → **New Project** → import the repo. Framework = Next.js (auto).
3. **Environment Variables** — add everything from `.env.production.example`:
   `DATABASE_URL`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`,
   `R2_SECRET_ACCESS_KEY`, `AUTH_SECRET`, `TOKEN_ENCRYPTION_KEY`, `CRON_SECRET`,
   `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ALLOWED_EMAILS`, `APP_TIMEZONE`,
   `SEED_DEMO=false`, `AUTH_TRUST_HOST=true`. Set `AUTH_URL` and
   `NEXT_PUBLIC_APP_URL` to the deployment domain. **Never** set `DEV_LOGIN`.
4. Deploy. (Build command stays `npm run build`, i.e. `prisma generate && next build`.)

> Licensing note: Vercel's free **Hobby** tier is for non-commercial use. For a
> company tool, use **Netlify's free tier** (allows commercial use) or **Vercel
> Pro**. The code is identical on both; on Netlify the Next.js runtime is detected
> automatically.

## 4. Initialize the database (once)

From your machine, pointed at the Neon DB:
```powershell
$env:DATABASE_URL="postgresql://...neon pooled..."
npx prisma db push                 # create all tables
node scripts/setup-accounts.cjs    # create the 4 real accounts + teams
```
Default new-account password is `Core5@2022` (override with `CRM_PASSWORD=...`).

## 5. Google OAuth

Google Cloud Console → OAuth client → Authorized redirect URIs (your domain):
```
https://<domain>/api/auth/callback/google
https://<domain>/api/google/callback
```
Keep the consent screen **Internal**.

## 6. Verify

- Sign in → chat → attach a big file: it should upload directly to R2 (progress
  bar) and preview/download via a signed link.
- Two users typing → the iOS-style dots appear (Postgres-backed).

## Costs

Free within: Neon 0.5 GB DB, R2 10 GB storage, Vercel/Netlify free tier.
R2 past 10 GB is ~$0.015/GB-month (100 GB ≈ $1.50/mo); no egress fees.
