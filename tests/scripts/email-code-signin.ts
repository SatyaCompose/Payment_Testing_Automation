import { chromium, devices, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { AUTH_FILE } from '../fixtures/auth';
import { STAGING_ORIGIN, isSignedInOnPage, isSignedInStorageState } from '../fixtures/authState';

/**
 * Sign in to KWH through Kinde's email one-time-code route and save the
 * session to tests/.auth/user.json — the alternative to the Google route in
 * interactive-signin.ts.
 *
 *   npm run auth:email -- <email> <code-file>
 *
 * The script submits the email, then waits for <code-file> to appear and
 * types its contents as the code. Write the emailed code into that file
 * (`echo 123456 > code.txt`) once it arrives.
 */
const [email, codeFile] = process.argv.slice(2);
const CODE_WAIT_MS = 10 * 60 * 1000;
const LAUNCH_ARGS = ['--start-maximized', '--disable-blink-features=AutomationControlled'];

/**
 * The saved session without its store login: Google's cookies (used by Google
 * Pay) and Cloudflare's clearance carry over, but the old account must not, or
 * the login page is skipped and the account can never be changed.
 */
function signedOutState() {
  if (!fs.existsSync(AUTH_FILE)) return undefined;
  const saved = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8'));
  const isGoogle = (host: string) => /(^|\.)(google\.[a-z.]+|youtube\.com)$/i.test(host);
  return {
    cookies: saved.cookies.filter((c: { name: string; domain: string }) => isGoogle(c.domain) || c.name.startsWith('cf_')),
    origins: (saved.origins ?? []).filter((o: { origin: string }) => isGoogle(new URL(o.origin).hostname)),
  };
}

async function main() {
  if (!email || !codeFile) throw new Error('Usage: npm run auth:email -- <email> <code-file>');
  fs.rmSync(codeFile, { force: true }); // a stale code must never be typed

  const browser = await chromium
    .launch({ headless: false, channel: 'chrome', args: LAUNCH_ARGS })
    .catch(() => chromium.launch({ headless: false, args: LAUNCH_ARGS }));
  // Same device options as the chromium-desktop project, so the Cloudflare
  // cookie captured here stays valid at test time (see interactive-signin.ts).
  const desktop = devices['Desktop Chrome'];
  const context = await browser.newContext({
    viewport: null, // page follows the window size
    userAgent: desktop.userAgent,
    storageState: signedOutState(),
  });
  const page = await context.newPage();
  try {
    await page.goto(
      `${STAGING_ORIGIN}/api/auth/login?post_login_redirect_url=${encodeURIComponent(`${STAGING_ORIGIN}/`)}`,
      { waitUntil: 'domcontentloaded' },
    );
    await page.getByLabel(/email/i).fill(email);
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    const codeInput = page.getByLabel(/code/i);
    await expect(codeInput).toBeVisible({ timeout: 30_000 });
    console.log(`CODE_REQUESTED — waiting for the code in ${codeFile}`);

    const deadline = Date.now() + CODE_WAIT_MS;
    while (!fs.existsSync(codeFile)) {
      if (Date.now() > deadline) throw new Error('No code was supplied within 10 minutes.');
      await new Promise((r) => setTimeout(r, 1000));
    }
    await codeInput.fill(fs.readFileSync(codeFile, 'utf-8').trim());
    fs.rmSync(codeFile, { force: true });
    await page.getByRole('button', { name: 'Continue', exact: true }).click();

    await expect.poll(() => isSignedInOnPage(page), { timeout: 90_000 }).toBe(true);
    // Fail-closed, as in interactive-signin.ts: never overwrite a saved
    // session with one that is not signed in.
    const state = await context.storageState();
    if (!isSignedInStorageState(state, STAGING_ORIGIN)) throw new Error('Captured session is not signed in — nothing saved.');
    fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true });
    fs.writeFileSync(AUTH_FILE, JSON.stringify(state, null, 2));
    console.log('SIGNED_IN — session saved to tests/.auth/user.json');
  } catch (err) {
    await page.screenshot({ path: `${codeFile}.failure.png` }).catch(() => undefined);
    throw err;
  } finally {
    await browser.close().catch(() => undefined);
  }
}

main().catch((err) => {
  console.error(`FAILED: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
