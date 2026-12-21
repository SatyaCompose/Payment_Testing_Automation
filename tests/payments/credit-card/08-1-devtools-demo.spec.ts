import { test, expect, chromium, devices, type Page } from '@playwright/test';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { CheckoutFlow } from '../../flows/CheckoutFlow';
import { PaymentPage } from '../../pages/PaymentPage';
import { OrderConfirmationPage } from '../../pages/OrderConfirmationPage';
import { TEST_CARDS } from '../../utils/testCards';

/**
 * Demo, not part of the regression: Credit Card 8.1 shown live, step by step,
 * in a visible Chromium with DevTools docked on the right, on the Network tab
 * filtered to "action" (only the site's frontastic/action calls), with the whole
 * screen recorded by ffmpeg:
 *   1. Dispatch Order API blocked (banner on the page says so)
 *   2. card payment submitted -> dispatchorder blocked -> orderstatus polling ->
 *      payment reversal -> riskifiedDenied -> "payment declined"
 *   3. Dispatch Order API unblocked (banner)
 *   4. card payment retried -> dispatchorder 200 -> order confirmation
 * Blocking uses Chrome's Network.setBlockedURLs with the pattern a person entered in
 * DevTools > Request conditions, so the Network tab shows the request as blocked.
 * Runs only with DEVTOOLS_DEMO=1. Video: screenshots/videos/<date>-8.1-cc-devtools-demo.mp4.
 *
 * DevTools opens on the panel saved in the profile, so the demo uses its own
 * throwaway profile with those DevTools preferences (a normal Playwright context
 * cannot be given them). Launch flags match the chromium-desktop project: the
 * Cybersource card fields do not load when the automation flags are on.
 */

/** A banner fixed at the top of the page, so the recording says what is happening. */
async function banner(page: Page, text: string, colour: string): Promise<void> {
  await page.evaluate(
    ([t, c]) => {
      let el = document.getElementById('kwh-demo-banner');
      if (!el) {
        el = document.createElement('div');
        el.id = 'kwh-demo-banner';
        el.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;padding:14px 20px;font:600 20px/1.3 system-ui,sans-serif;color:#fff;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.3)';
        document.body.appendChild(el);
      }
      el.textContent = t;
      el.style.background = c;
    },
    [text, colour],
  );
}

/** The pattern a person typed into DevTools > Request conditions to block Dispatch Order. */
const DISPATCH_PATTERN = '*://kwh-kitchenwarehouse.frontastic.io/frontastic/action/checkout/dispatchorder';

const DEBUG_PORT = 9333;

/**
 * Ticks or unticks the dispatchorder rule in DevTools > Request conditions, by running a
 * small script inside the DevTools window (reached over Chrome's debugging port; Playwright
 * cannot click inside DevTools itself). Returns the checkbox state, or a reason it failed.
 */
async function setRuleTicked(want: boolean): Promise<boolean | string> {
  try {
    const list = (await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json()) as { url: string; webSocketDebuggerUrl?: string }[];
    const target = list.find((t) => t.url.startsWith('devtools://') && t.webSocketDebuggerUrl);
    if (!target) return 'no DevTools window';
    const expression = `(() => {
      const want = ${want};
      const all = [];
      const walk = (n) => { if (!n) return; all.push(n); if (n.shadowRoot) walk(n.shadowRoot); for (const c of n.children || []) walk(c); };
      walk(document.documentElement);
      const near = (start) => {
        let p = start;
        for (let i = 0; i < 8 && p; i++) {
          const sub = []; const w = (n) => { if (!n) return; sub.push(n); if (n.shadowRoot) w(n.shadowRoot); for (const c of n.children || []) w(c); }; w(p);
          const cb = sub.find((n) => n.matches && n.matches('input[type=checkbox]'));
          if (cb) return cb;
          p = p.parentElement || (p.getRootNode && p.getRootNode().host);
        }
        return null;
      };
      // The rules are greyed out until "Enable blocking and throttling" is on.
      if (want) {
        const label = all.find((n) => n.nodeType === 1 && n.children && n.children.length < 4 && /enable blocking/i.test(n.textContent || ''));
        const master = label && near(label);
        if (master && !master.checked) master.click();
      }
      const row = all.find((n) => n.nodeType === 1 && n.children && n.children.length < 6 && (n.textContent || '').includes('checkout/dispatchorder') && n.querySelector);
      if (!row) return 'rule not visible';
      // The rule's checkbox: the nearest checkbox at or above the row, looking through shadow roots.
      let p = row;
      for (let i = 0; i < 8 && p; i++) {
        const sub = []; const w = (n) => { if (!n) return; sub.push(n); if (n.shadowRoot) w(n.shadowRoot); for (const c of n.children || []) w(c); }; w(p);
        const cb = sub.find((n) => n.matches && n.matches('input[type=checkbox]'));
        if (cb) { if (cb.checked !== want) cb.click(); return cb.checked; }
        p = p.parentElement || (p.getRootNode && p.getRootNode().host);
      }
      return 'checkbox not found';
    })()`;
    const ws = new WebSocket(target.webSocketDebuggerUrl!);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const reply = await new Promise<{ result?: { result?: { value?: unknown } } }>((res) => {
      ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); if (d.id === 1) res(d); };
      ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true } }));
    });
    ws.close();
    const value = reply.result?.result?.value;
    console.log(`[devtools-demo] Request conditions rule -> ${String(value)}`);
    return value as boolean | string;
  } catch (err) {
    return `DevTools not reachable: ${(err as Error).message}`;
  }
}

/** A pause so a person watching can read the banner and the Network tab; not a wait for the app. */
const viewerPause = (ms = 4000) => new Promise((r) => setTimeout(r, ms));

test('8.1 Credit Card dispatch block, step by step with DevTools Network (demo)', async ({}, testInfo) => {
  test.skip(process.env.DEVTOOLS_DEMO !== '1', 'Set DEVTOOLS_DEMO=1 to run the DevTools demo');
  test.setTimeout(15 * 60_000);

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'kwh-devtools-'));
  fs.mkdirSync(path.join(profile, 'Default'), { recursive: true });
  fs.writeFileSync(
    path.join(profile, 'Default', 'Preferences'),
    // The names and values DevTools itself saved when a person set this up by hand
    // (read from the learning tab's profile): Network panel, docked right, filter "action".
    JSON.stringify({
      devtools: {
        preferences: {
          'panel-selected-tab': '"network"',
          currentDockState: '"right"',
          'network-text-filter': '"action"',
          // Drawer open on Request conditions, with the dispatchorder rule present but unticked.
          'drawer-view-tab-order': JSON.stringify({ 'console-view': 10, 'network.blocked-urls': 20 }),
          'drawer-view-selected-tab': '"network.blocked-urls"',
          'closeable-tabs': JSON.stringify({ 'network.blocked-urls': true }),
          'inspector.drawer-split-view-state': JSON.stringify({ horizontal: { size: 0, showMode: 'Both' } }),
          'network-blocked-patterns': JSON.stringify([{ enabled: false, urlPattern: DISPATCH_PATTERN, conditions: 'BLOCKING' }]),
          'resource-view-tab': '"preview"',
        },
      },
    }),
  );
  const context = await chromium.launchPersistentContext(profile, {
    headless: false,
    viewport: null,
    userAgent: devices['Desktop Chrome'].userAgent,
    ignoreHTTPSErrors: true,
    slowMo: Number(process.env.DEMO_SLOW_MO_MS ?? 200),
    args: ['--auto-open-devtools-for-tabs', '--start-maximized', '--disable-blink-features=AutomationControlled', `--remote-debugging-port=${DEBUG_PORT}`],
    ignoreDefaultArgs: ['--enable-automation'],
  });

  const out = path.resolve('screenshots/videos', `${new Date().toISOString().slice(0, 10)}-8.1-cc-devtools-demo.mp4`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  // Record only the browser window's area of the screen: the whole desktop would also
  // capture whatever else is open. (Not by window title: the title follows the page.)
  const page0 = context.pages()[0] ?? (await context.newPage());
  const win = await page0.evaluate(() => {
    const k = window.devicePixelRatio;
    const even = (n: number) => Math.floor((n * k) / 2) * 2;
    return { x: Math.max(0, even(screenX)), y: Math.max(0, even(screenY)), w: even(outerWidth), h: even(outerHeight) };
  });
  const ffmpeg = spawn(process.env.FFMPEG ?? 'ffmpeg', [
    '-y', '-f', 'gdigrab', '-framerate', '12',
    '-offset_x', String(win.x), '-offset_y', String(win.y), '-video_size', `${win.w}x${win.h}`, '-i', 'desktop',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', out,
  ], { stdio: ['pipe', 'ignore', 'ignore'] });

  try {
    const page = page0;
    const flow = new CheckoutFlow(page);
    const paymentPage = new PaymentPage(page);
    const confirmationPage = new OrderConfirmationPage(page);
    const card = { number: TEST_CARDS.visa_approved.number, expiryMonth: '12', expiryYear: '2030', cvv: TEST_CARDS.visa_approved.cvv };

    // Counts card payments created and reversed, to know when the failure is fully handled.
    let created = 0;
    let reversed = 0;
    let reversalStatus = '';
    page.on('request', (r) => { if (/method=create/i.test(r.url())) created++; });
    page.on('response', async (r) => {
      if (!/method=reversal/i.test(r.url()) || r.status() >= 300) return;
      reversed++;
      // The same response a person opens in DevTools > Preview: paymentStatus "REFUNDED".
      reversalStatus = await r.json().then((b) => b?.data?.paymentStatus ?? '', () => '');
    });

    await flow.arriveAtPayment({ userType: 'guest-existing-email', shipping: 'standard', region: 'AU', payment: 'credit-card' });
    // The test fixtures do this for every test; this demo builds its own browser, so it does it here.
    await OrderConfirmationPage.markStartingPoint(page);

    // 1. Block the Dispatch Order API by ticking the rule in DevTools > Request conditions.
    // If the DevTools panel cannot be driven, block the same pattern through Chrome directly.
    const cdp = await context.newCDPSession(page);
    const viaPanel = (await setRuleTicked(true)) === true;
    if (!viaPanel) {
      await cdp.send('Network.enable');
      await cdp.send('Network.setBlockedURLs', { urls: [DISPATCH_PATTERN] });
    }
    console.log(`[devtools-demo] blocking via ${viaPanel ? 'DevTools Request conditions' : 'Network.setBlockedURLs'}`);
    await banner(page, `Step 1 · Dispatch Order API BLOCKED (Request conditions) — ${DISPATCH_PATTERN}`, '#b91c1c');
    await viewerPause();

    // 2. Pay by card: dispatch fails, the site reverses the payment and declines.
    await banner(page, 'Step 2 · Paying by card — watch dispatchorder (blocked), orderstatus, payment reversal', '#b45309');
    await paymentPage.fillCreditCard(card);
    await paymentPage.submitCreditCardOnce(); // one attempt, one blocked dispatchorder, one reversal
    // The failure is handled once a reversal has come back and the decline is on screen.
    await expect.poll(() => reversed, { timeout: 180_000 }).toBeGreaterThan(0);
    await paymentPage.expectPaymentDeclined();
    await banner(page, `Step 2 · Payment DECLINED — reversal: paymentStatus ${reversalStatus || 'reversed'}`, '#b45309');
    await viewerPause(6000);

    // 3. Unblock the Dispatch Order API: untick the Request conditions rule.
    if (viaPanel) await setRuleTicked(false);
    else await cdp.send('Network.setBlockedURLs', { urls: [] });
    await banner(page, 'Step 3 · Dispatch Order API UNBLOCKED — next dispatchorder goes through', '#1d4ed8');
    await viewerPause();

    // 4. Retry by card. The card fields keep their values after the decline, and typing
    // again appends to them ("4111…1111 111111"), so the retry only presses Pay.
    await banner(page, 'Step 4 · Retrying the card payment', '#047857');
    await paymentPage.submitCreditCardOnce();
    const orderNumber = await confirmationPage.expectSuccess();
    expect(orderNumber).not.toBe('');
    await banner(page, `Step 4 · Order placed: ${orderNumber}`, '#047857');
    testInfo.annotations.push({ type: 'order', description: orderNumber });
    await viewerPause(6000);
  } finally {
    ffmpeg.stdin?.write('q');
    await new Promise((r) => ffmpeg.once('exit', r));
    await context.close();
    fs.rmSync(profile, { recursive: true, force: true });
    console.log(`[devtools-demo] video: ${out}`);
  }
});
