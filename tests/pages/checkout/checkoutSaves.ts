import { expect, type Page, type Request } from '@playwright/test';

const SAVE_CALLS = /frontastic\/action\/checkout\/(updateCheckoutDetails|details|validatestock)/i;

/**
 * Tracks the checkout's background saves. Completing the address fires an
 * updateCheckoutDetails without a shipping method, which resets it to Standard;
 * if Express is clicked while that is in flight, the last save to land wins.
 * `settled()` resolves once no save is running and none has started for 1s.
 * (waitForLoadState('networkidle') can't do this: it stays resolved after load.)
 */
export function trackCheckoutSaves(page: Page): { settled: () => Promise<void>; stop: () => void } {
  const running = new Set<Request>();
  let lastActivity = Date.now();
  const onStart = (r: Request) => {
    if (!SAVE_CALLS.test(r.url())) return;
    running.add(r);
    lastActivity = Date.now();
  };
  const onEnd = (r: Request) => {
    if (running.delete(r)) lastActivity = Date.now();
  };
  page.on('request', onStart);
  page.on('requestfinished', onEnd);
  page.on('requestfailed', onEnd);
  return {
    settled: () =>
      expect
        .poll(() => running.size === 0 && Date.now() - lastActivity > 1_000, {
          message: 'checkout background saves should finish',
          timeout: 30_000,
        })
        .toBe(true),
    stop: () => {
      page.off('request', onStart);
      page.off('requestfinished', onEnd);
      page.off('requestfailed', onEnd);
    },
  };
}
