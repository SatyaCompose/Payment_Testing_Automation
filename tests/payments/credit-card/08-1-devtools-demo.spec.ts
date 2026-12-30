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

const DEBUG_PORT = Number(process.env.DEVTOOLS_PORT ?? 9333); // a second run alongside needs its own port

/**
 * Ticks or unticks the dispatchorder rule in DevTools > Request conditions, by running a
 * small script inside the DevTools window (reached over Chrome's debugging port; Playwright
 * cannot click inside DevTools itself). Returns the checkbox state, or a reason it failed.
 */
async function setRuleTicked(want: boolean): Promise<boolean | string> {
  const value = await devtoolsEval(`(() => {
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
      const cb = near(row);
      if (!cb) return 'checkbox not found';
      if (cb.checked !== want) cb.click();
      return cb.checked;
    })()`);
  console.log(`[devtools-demo] Request conditions rule -> ${String(value)}`);
  return value as boolean | string;
}

/**
 * Selects the last Network row whose name contains `name` (skipping CORS preflights), so
 * the details pane shows it (Preview, as the profile sets). Returns true or a reason.
 */
async function selectNetworkRow(name: string, tab = 'Preview', expandJson = false, filterText = 'action'): Promise<unknown> {
  const walk = `const all = []; const walk = (n) => { if (!n) return; all.push(n); if (n.shadowRoot) walk(n.shadowRoot); for (const c of n.children || []) walk(c); }; walk(document.documentElement);
      const press = (el) => { for (const type of ['mousedown', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(type, { bubbles: true, composed: true })); };`;
  // Set the Network filter ("action" for the site's calls, "beacon" for Riskified); a navigation can also clear it.
  const refiltered = await devtoolsEval(`(() => { ${walk}
      const filter = all.find((n) => n.tagName === 'INPUT' && n.getAttribute('placeholder') === 'Filter');
      if (!filter) return false;
      // Always re-apply: after the Afterpay/PayPal redirect DevTools keeps the text but stops filtering.
      filter.value = ''; filter.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      filter.value = ${JSON.stringify(filterText)}; filter.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      return true;
    })()`);
  if (refiltered === true) await viewerPause(800); // the list re-renders with the new filter
  // DevTools only renders the rows on screen. After a long wait the list holds hundreds of
  // requests, so scroll it to the bottom (the newest calls) before looking for the row.
  await devtoolsEval(`(() => { ${walk}
      all.filter((n) => n.scrollHeight > n.clientHeight + 20 && n.querySelector && n.querySelector('tr')).forEach((n) => { n.scrollTop = n.scrollHeight; });
      return true;
    })()`);
  await viewerPause(600);
  // With DevTools docked right only the Name column shows, so a CORS preflight row (OPTIONS) looks the
  // same as the real call. Pick the last match; if its pane turns out to be the preflight, take the one before.
  let row: unknown = 'row not found';
  let tabbed: unknown = row;
  for (let fromEnd = 0; fromEnd < 2; fromEnd++) {
    row = await devtoolsEval(`(() => { ${walk}
        const rows = all.filter((n) => n.tagName === 'TR' && n.offsetParent !== null && (n.textContent || '').includes(${JSON.stringify(name)}) && !(n.textContent || '').includes('preflight'));
        const r = rows[rows.length - 1 - ${fromEnd}];
        if (!r) return 'row not found';
        r.scrollIntoView({ block: 'center' });
        press(r.querySelector('td') || r);
        return true;
      })()`);
    // The details pane opens after the click, so its tab (Headers / Preview / Response) is clicked separately.
    await viewerPause(800);
    tabbed = row === true
      ? await devtoolsEval(`(() => { ${walk}
          const t = all.find((n) => n.getAttribute && n.getAttribute('role') === 'tab' && (n.textContent || '').trim() === ${JSON.stringify(tab)});
          if (!t) return 'tab not found';
          press(t);
          return true;
        })()`)
      : row;
    if (tabbed !== true) break;
    await viewerPause(500);
    const isPreflight = await devtoolsEval(`(() => { ${walk}
        return all.some((n) => n.offsetParent !== null && n.children && n.children.length === 0 && /preflight request|^OPTIONS$/i.test((n.textContent || '').trim()));
      })()`);
    if (isPreflight !== true) break;
    console.log(`[devtools-demo] "${name}" row was the preflight; selecting the real call`);
  }
  if (tabbed === true && expandJson) {
    // Preview's JSON tree opens one level deep; expand the collapsed nodes (e.g. data: {…paymentStatus…}).
    await viewerPause(800);
    const opened = await devtoolsEval(`(() => { ${walk}
        const closed = all.filter((n) => n.getAttribute && n.getAttribute('role') === 'treeitem' && n.getAttribute('aria-expanded') === 'false').slice(0, 20);
        closed.forEach((n) => press(n));
        return closed.length;
      })()`);
    console.log(`[devtools-demo] expanded ${String(opened)} Preview node(s)`);
  }
  console.log(`[devtools-demo] select Network row "${name}" (${tab}) -> ${String(row)} / ${String(tabbed)}`);
  return tabbed;
}

/** Runs a script inside the DevTools window (over Chrome's debugging port; Playwright cannot reach DevTools). */
async function devtoolsEval(expression: string): Promise<unknown> {
  try {
    const list = (await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json()) as { url: string; webSocketDebuggerUrl?: string }[];
    const target = list.find((t) => t.url.startsWith('devtools://') && t.webSocketDebuggerUrl);
    if (!target) return 'no DevTools window';
    const ws = new WebSocket(target.webSocketDebuggerUrl!);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const reply = await new Promise<{ result?: { result?: { value?: unknown } } }>((res) => {
      ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); if (d.id === 1) res(d); };
      ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true } }));
    });
    ws.close();
    return reply.result?.result?.value;
  } catch (err) {
    return `DevTools not reachable: ${(err as Error).message}`;
  }
}

/** A pause so a person watching can read the banner and the Network tab; not a wait for the app. */
const viewerPause = (ms = 4000) => new Promise((r) => setTimeout(r, ms));

type DemoMethod = 'credit-card' | 'paypal' | 'afterpay';
const METHODS: Record<DemoMethod, { label: string; code: string }> = {
  'credit-card': { label: 'Credit Card', code: 'cc' },
  paypal: { label: 'PayPal', code: 'pp' },
  afterpay: { label: 'Afterpay', code: 'ap' },
};
const method = (process.env.DEMO_METHOD ?? 'credit-card') as DemoMethod;
const { label, code } = METHODS[method] ?? METHODS['credit-card'];
// DEMO_FLOW=beacon: a normal payment (no blocking), Network filtered to "beacon", to show Riskified's beacon call.
const beaconOnly = process.env.DEMO_FLOW === 'beacon';
// DEMO_RETRY_METHOD: section 7 — the blocked first payment is retried with a different method.
const retryMethod = (process.env.DEMO_RETRY_METHOD ?? method) as DemoMethod;
const cross = !beaconOnly && retryMethod !== method;
const { label: retryLabel, code: retryCode } = METHODS[retryMethod] ?? METHODS[method];
// The doc's section 7 ids: CC → PayPal 7.2, CC → Afterpay 7.3; PayPal/Afterpay → CC 7.1; PayPal → Afterpay / Afterpay → PayPal 7.3.
const crossId = method === 'credit-card' ? (retryMethod === 'paypal' ? '7.2' : '7.3') : retryMethod === 'credit-card' ? '7.1' : '7.3';

test(cross ? `${crossId} ${label} fails → retry with ${retryLabel}, DevTools Network (demo)` : beaconOnly ? `8.2 ${label} Riskified beacon on a normal payment, DevTools Network (demo)` : `8.1 ${label} dispatch block, step by step with DevTools Network (demo)`, async ({}, testInfo) => {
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
          'network-text-filter': beaconOnly ? '"beacon"' : '"action"',
          // Drawer open on Request conditions, with the dispatchorder rule present but unticked.
          'drawer-view-tab-order': JSON.stringify({ 'console-view': 10, 'network.blocked-urls': 20 }),
          'drawer-view-selected-tab': '"network.blocked-urls"',
          'closeable-tabs': JSON.stringify({ 'network.blocked-urls': true }),
          'inspector.drawer-split-view-state': JSON.stringify({ horizontal: { size: 0, showMode: 'Both' } }),
          'network-blocked-patterns': JSON.stringify([{ enabled: false, urlPattern: DISPATCH_PATTERN, conditions: 'BLOCKING' }]),
          'resource-view-tab': '"preview"',
          // Keep requests across the Afterpay/PayPal redirects, or the list is cleared on return.
          'network-log.preserve-log': 'true',
        },
      },
      // No "Save password?" bubble over DevTools after the Afterpay/PayPal login.
      credentials_enable_service: false,
      profile: { password_manager_enabled: false },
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

  const out = path.resolve('screenshots/videos', `${new Date().toISOString().slice(0, 10)}-${cross ? `${crossId}-${code}-to-${retryCode}` : `8.1-${code}-${beaconOnly ? 'beacon' : 'devtools-demo'}`}.mp4`);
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
  // The doc's 8.1 evidence: window shots (page + DevTools) and page shots, all from this one order.
  // Section 8 has three cases: 8.1 dispatch block + retry, 8.2 Riskified beacon, 8.3 Riskified override.
  const shotDir = path.resolve('screenshots', cross ? `${crossId}-${code}-fail-retry-${retryCode}` : beaconOnly ? `8.2-${code}-riskified-beacon` : `8.1-${code}-dispatch-block-retry`);
  fs.mkdirSync(shotDir, { recursive: true });
  const windowShot = async (name: string) => {
    await viewerPause(1500); // let DevTools paint the selected row before the frame is grabbed
    // The window draws itself (PrintWindow), so notifications or anything on top are not captured.
    const file = path.join(shotDir, `chromium-desktop-${name}.png`);
    const ok = await new Promise<boolean>((r) => spawn('powershell.exe', [
      '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.resolve('tests/scripts/window-shot.ps1'), '-ProfileDir', profile, '-Out', file,
    ], { stdio: 'ignore' }).once('exit', (code) => r(code === 0)));
    if (ok) return;
    console.log(`[devtools-demo] window capture failed for ${name}; falling back to the screen area`);
    await new Promise((r) => spawn(process.env.FFMPEG ?? 'ffmpeg', [
      '-y', '-f', 'gdigrab', '-offset_x', String(win.x), '-offset_y', String(win.y), '-video_size', `${win.w}x${win.h}`,
      '-i', 'desktop', '-frames:v', '1', path.join(shotDir, `chromium-desktop-${name}.png`),
    ], { stdio: 'ignore' }).once('exit', r));
  };

  try {
    const page = page0;
    const flow = new CheckoutFlow(page);
    const paymentPage = new PaymentPage(page);
    const confirmationPage = new OrderConfirmationPage(page);
    const card = { number: TEST_CARDS.visa_approved.number, expiryMonth: '12', expiryYear: '2030', cvv: TEST_CARDS.visa_approved.cvv };
    // One payment attempt per call: a retry click would be a second attempt against the block.
    const pay = async (retry: boolean) => {
      if (retry && cross) {
        // Section 7: switch to the other method for the retry.
        await paymentPage.selectMethod(retryMethod);
        if (retryMethod === 'credit-card') {
          await paymentPage.fillCreditCard(card);
          await paymentPage.submitCreditCardOnce();
        } else if (retryMethod === 'paypal') {
          await paymentPage.payWithPayPal(process.env.PAYPAL_SANDBOX_EMAIL!, process.env.PAYPAL_SANDBOX_PASSWORD!);
        } else {
          await paymentPage.payWithAfterpay(process.env.AFTERPAY_SANDBOX_EMAIL!, process.env.AFTERPAY_SANDBOX_PASSWORD!);
        }
        return;
      }
      if (method === 'credit-card') {
        if (!retry) await paymentPage.fillCreditCard(card);
        await paymentPage.submitCreditCardOnce();
      } else if (method === 'paypal') {
        if (retry) {
          // Signed out of PayPal again, so the retry gets the login screen the PayPal step expects.
          await context.clearCookies({ domain: /paypal\.com$/ });
          await paymentPage.selectMethod('paypal');
        }
        await paymentPage.payWithPayPal(process.env.PAYPAL_SANDBOX_EMAIL!, process.env.PAYPAL_SANDBOX_PASSWORD!);
      } else {
        if (retry) await paymentPage.selectMethod('afterpay');
        await paymentPage.payWithAfterpay(process.env.AFTERPAY_SANDBOX_EMAIL!, process.env.AFTERPAY_SANDBOX_PASSWORD!);
      }
    };

    // Counts card payments created and reversed, to know when the failure is fully handled.
    // Riskified's browser beacon: beacon.riskified.com/?shop=…&sid=<cart_token>.
    let cartToken = '';
    page.on('request', (r) => {
      const m = /beacon\.riskified\.com\/\?.*\bsid=([\w-]+)/i.exec(r.url());
      if (m) cartToken = m[1];
    });
    let reversed = 0;
    let reversalStatus = '';
    let dispatchBlocked = false;
    page.on('requestfailed', (r) => { if (/checkout\/dispatchorder/.test(r.url())) dispatchBlocked = true; });
    // Card payments: after the failed dispatch the site declines, retries, and only then calls the
    // reversal (can take several minutes). riskifiedDenied is only a fallback if no reversal ever comes.
    let denied = false;
    page.on('response', (r) => { if (/checkout\/riskifiedDenied/i.test(r.url()) && r.status() < 300) denied = true; });
    page.on('response', async (r) => {
      if (!/method=reversal/i.test(r.url())) return;
      reversed++;
      // The same response a person opens in DevTools > Preview: paymentStatus "REFUNDED".
      // (Staging's PayPal reversal can time out at Frontastic: then the status code is shown.)
      // Body shapes differ by method (CC: data.paymentStatus; Afterpay nests it elsewhere), so search the text.
      reversalStatus = r.status() < 300
        ? await r.text().then((t) => t.match(/"paymentStatus"\s*:\s*"(\w+)"/i)?.[1] ?? (/refunded/i.test(t) ? 'REFUNDED' : ''), () => '')
        : `HTTP ${r.status()}`;
    });

    await flow.arriveAtPayment(
      method === 'credit-card'
        ? { userType: 'guest-existing-email', shipping: 'standard', region: 'AU', payment: 'credit-card', ...(retryMethod === 'afterpay' ? { minCartTotalAud: 100 } : {}) }
        : { userType: 'new-user', shipping: 'standard', region: 'AU', payment: method, ...(method === 'afterpay' || retryMethod === 'afterpay' ? { minCartTotalAud: 100 } : {}) },
    );
    // The test fixtures do this for every test; this demo builds its own browser, so it does it here.
    await OrderConfirmationPage.markStartingPoint(page);

    if (beaconOnly) {
      // Normal payment; the beacon fires as the checkout loads and is kept by Preserve log.
      await banner(page, `Riskified beacon · paying by ${label} normally — Network filtered to "beacon"`, '#6d28d9');
      await pay(false);
      const placed = (await confirmationPage.expectSuccess()).match(/CT-\d+/)?.[0] ?? '';
      expect(placed).not.toBe('');
      expect(cartToken, 'Riskified beacon (beacon.riskified.com ?sid=) fired').not.toBe('');
      await banner(page, `Order ${placed} · Riskified beacon fired — cart_token (sid) ${cartToken}`, '#6d28d9');
      await confirmationPage.expandOrderSummary();
      await page.getByText(/^\s*order\s*summary\s*$/i).first().scrollIntoViewIfNeeded().catch(() => {});
      await selectNetworkRow('sid=', 'Headers', false, 'beacon'); // Headers: the Request URL names beacon.riskified.com and the sid
      await windowShot('devtools-riskified-beacon');
      console.log(`[devtools-demo] riskified cart_token: ${cartToken} (order ${placed})`);
      testInfo.annotations.push({ type: 'order', description: placed }, { type: 'cart_token', description: cartToken });
      return;
    }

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
    await banner(page, `Step 2 · Paying by ${label} — watch dispatchorder (blocked), orderstatus, payment reversal`, '#b45309');
    await pay(false);
    await expect.poll(() => dispatchBlocked, { timeout: 120_000 }).toBe(true);
    await selectNetworkRow('dispatchorder', 'Headers'); // Headers shows "(blocked:devtools)"
    await windowShot('devtools-dispatch-blocked');
    // The failure is handled once a reversal has come back and the decline is on screen.
    await expect.poll(() => reversed > 0, { timeout: 360_000 }).toBe(true).catch(() => {
      console.log(`[devtools-demo] no reversal call within 6 min (riskifiedDenied seen: ${denied})`);
    });
    expect(reversed > 0 || denied, 'payment reversed (reversal call) or denied after the failed dispatch').toBe(true);
    await paymentPage.expectPaymentDeclined();
    await banner(page, reversed > 0 ? `Step 2 · Payment DECLINED — reversal: paymentStatus ${reversalStatus || 'reversed'}` : 'Step 2 · Payment DECLINED — riskifiedDenied (payment reversed on the server)', '#b45309');
    // Preview shows paymentStatus REFUNDED; when the body has none (PayPal), Headers shows the 200.
    // Always Preview, with the JSON expanded, so the REFUNDED status itself is on screen.
    await selectNetworkRow(reversed > 0 ? 'method=reversal' : 'riskifiedDenied', 'Preview', true);
    await windowShot('devtools-refund');
    await viewerPause(4000);

    // 3. Unblock the Dispatch Order API: untick the Request conditions rule.
    if (viaPanel) await setRuleTicked(false);
    else await cdp.send('Network.setBlockedURLs', { urls: [] });
    await banner(page, 'Step 3 · Dispatch Order API UNBLOCKED — next dispatchorder goes through', '#1d4ed8');
    await viewerPause();

    // 4. Retry with the same method. Card fields keep their values after the decline, and
    // typing again appends to them ("4111…1111 111111"), so a card retry only presses Pay.
    await banner(page, cross ? `Step 4 · Retrying with ${retryLabel}` : `Step 4 · Retrying the ${label} payment`, '#047857');
    const reversedBeforeRetry = reversed;
    await pay(true);
    const orderNumber = await confirmationPage.expectSuccess();
    expect(orderNumber).not.toBe('');
    await banner(page, `Step 4 · Order placed: ${orderNumber}`, '#047857');
    // With DevTools docked the page is in its tablet layout, where "Order summary" starts collapsed.
    await confirmationPage.expandOrderSummary();
    await page.getByText(/^\s*order\s*summary\s*$/i).first().scrollIntoViewIfNeeded().catch(() => {});
    await selectNetworkRow('dispatchorder', 'Preview');
    await windowShot('devtools-order-confirmation');

    // Card payments: the earlier authorisation can be reversed during the retry rather than at the
    // failure. If that reversal call shows up now, it is the refund evidence: re-take that shot.
    if (reversed > reversedBeforeRetry && reversedBeforeRetry === 0) {
      console.log(`[devtools-demo] reversal arrived during the retry (paymentStatus ${reversalStatus || '?'})`);
      await banner(page, `Earlier payment reversed during the retry — paymentStatus ${reversalStatus || 'reversed'}`, '#b45309');
      await selectNetworkRow('method=reversal', 'Preview', true);
      await windowShot('devtools-refund');
    }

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
