import { test, expect } from "@playwright/test";

/**
 * Smoke tests that run without a database or Google.
 *
 * The full flows from the spec (create lead, drag stage, log call, schedule a
 * meeting with a mocked Google API) require a seeded test DB and an
 * authenticated session. Scaffold those by:
 *   1. pointing DATABASE_URL at a disposable Postgres and running `npm run db:seed`,
 *   2. stubbing the NextAuth session cookie (or a test-only credentials provider),
 *   3. intercepting `https://www.googleapis.com/**` with page.route() to return
 *      canned Calendar/Gmail responses.
 * The hooks below show where each would attach.
 */

test("unauthenticated users are redirected to the login page", async ({ page }) => {
  await page.goto("/crm/pipeline");
  await expect(page).toHaveURL(/\/login/);
});

test("login page renders Core5 branding and the Google button", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Core5 CRM")).toBeVisible();
  await expect(page.getByRole("button", { name: /Sign in with Google/i })).toBeVisible();
});

test("the Google OAuth consent is restricted (allowlist copy present on error)", async ({ page }) => {
  await page.goto("/login?error=AccessDenied");
  await expect(page.getByText(/not on the allowed list/i)).toBeVisible();
});

test.describe("authenticated flows (needs seeded DB + mocked Google)", () => {
  test.skip(true, "Enable once a test DB + session stub + googleapis route mocks are wired (see file header).");

  test("create a lead, drag it to another stage, log a call, schedule a meeting", async () => {
    // 1. inject session cookie
    // 2. await page.goto('/crm/pipeline'); click New; fill institution; Save
    // 3. drag the card from "New" to "Qualified"; expect tracking message
    // 4. open the lead; Log Call; expect Called On to update
    // 5. page.route('**/calendar/v3/**', fulfill with a Meet link); Schedule Meeting; expect Join Google Meet
  });
});
