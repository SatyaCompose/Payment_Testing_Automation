import { expect, type Page, type Response, type TestInfo } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { screenshotsRoot } from '../../utils/runTimestamp';

/**
 * The site's own order-creation call, made by the browser right after the
 * payment is authorised (observed: authorize → riskifiedDecide → dispatchorder).
 */
export const DISPATCH_ORDER_URL = /frontastic\/action\/checkout\/dispatchorder/i;
// PayPal reverses via payment?method=reversal; Afterpay via afterPayPayment?method=reversal.
const REVERSAL_URL = /ct-payment-extension\/[a-z]*payment\?method=reversal/i;

/**
 * Fail only the first Dispatch Order call with a 500; later calls go through.
 * On that failure the site itself polls orderstatus, then calls
 * `ct-payment-extension/payment?method=reversal` to reverse the authorised
 * payment, and shows "… payment declined. Please select an alternative payment
 * method." The site retries the reversal when an attempt times out (599), so
 * only a 2xx counts. `waitForReversal` starts its clock when called (after
 * payment), but the listener is attached now so an early reversal isn't missed.
 */
export async function blockFirstDispatchOrder(
  page: Page,
): Promise<{ waitForReversal: (timeoutMs?: number) => Promise<Response> }> {
  let calls = 0;
  await page.route(DISPATCH_ORDER_URL, (route) =>
    ++calls === 1
      ? route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Simulated dispatch failure' }),
        })
      : route.continue(),
  );
  let resolveReversal!: (r: Response) => void;
  const reversed = new Promise<Response>((resolve) => (resolveReversal = resolve));
  page.on('response', (r) => {
    if (REVERSAL_URL.test(r.url()) && r.status() < 300) resolveReversal(r);
  });
  const waitForReversal = (timeoutMs = 180_000): Promise<Response> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`No successful payment reversal within ${timeoutMs / 1000}s`)), timeoutMs);
    });
    return Promise.race([reversed, timeout]).finally(() => clearTimeout(timer));
  };
  return { waitForReversal };
}

/**
 * The declined message the site shows once the reversal completes. Targeted by
 * its own text: a bare role="alert" also matches Next.js's route announcer.
 */
export async function expectPaymentDeclined(page: Page): Promise<void> {
  await expect(page.getByText(/payment declined\. please select an alternative payment method/i)).toBeVisible({
    timeout: 60_000,
  });
}

/** Full-page shot of the declined state, beside the test's order-confirmation shot. */
export async function captureDispatchBlockedScreenshot(page: Page, testId: string, testInfo: TestInfo): Promise<string> {
  const dir = path.join(screenshotsRoot(), testId);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${testInfo.project.name}-dispatch-blocked.png`);
  await page.screenshot({ path: file, fullPage: true });
  await testInfo.attach('dispatch-blocked', { path: file, contentType: 'image/png' });
  return file;
}
