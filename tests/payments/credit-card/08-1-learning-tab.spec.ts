import { test, chromium, devices, type Page } from '@playwright/test';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { CheckoutFlow } from '../../flows/CheckoutFlow';

/**
 * Learning tab, not part of the regression: opens a visible Chromium (same flags
 * as the chromium-desktop project) with DevTools, takes a guest checkout to the
 * Credit Card payment step, then hands over to a person and waits until they close
 * the window. The window's area of the screen is recorded, and the browser profile
 * is kept so the DevTools settings the person chose (panel, dock side, request
 * blocking rules, Network filter) can be read from its Preferences file afterwards.
 * Runs only with LEARN_TAB=1. Profile dir: LEARN_PROFILE (required).
 */

async function banner(page: Page, text: string): Promise<void> {
  await page.evaluate((t) => {
    let el = document.getElementById('kwh-demo-banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'kwh-demo-banner';
      el.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;padding:12px 20px;font:600 18px/1.3 system-ui,sans-serif;color:#fff;background:#1d4ed8;text-align:center';
      document.body.appendChild(el);
    }
    el.textContent = t;
  }, text);
}

test('learning tab: person drives DevTools at the payment step', async () => {
  test.skip(process.env.LEARN_TAB !== '1', 'Set LEARN_TAB=1 to open the learning tab');
  test.setTimeout(70 * 60_000);
  const profile = process.env.LEARN_PROFILE!;
  fs.mkdirSync(path.join(profile, 'Default'), { recursive: true });
  // Open on the Network panel, docked right, filtered to the site's "action" calls, keeping requests across redirects.
  const prefsFile = path.join(profile, 'Default', 'Preferences');
  if (!fs.existsSync(prefsFile)) {
    fs.writeFileSync(prefsFile, JSON.stringify({
      devtools: { preferences: {
        'panel-selected-tab': '"network"', currentDockState: '"right"', 'network-text-filter': JSON.stringify(process.env.LEARN_FILTER ?? 'action'),
        'network-log.preserve-log': 'true', 'resource-view-tab': '"preview"',
      } },
      credentials_enable_service: false, profile: { password_manager_enabled: false },
    }));
  }

  const context = await chromium.launchPersistentContext(profile, {
    headless: false,
    viewport: null,
    userAgent: devices['Desktop Chrome'].userAgent,
    ignoreHTTPSErrors: true,
    args: ['--auto-open-devtools-for-tabs', '--start-maximized', '--disable-blink-features=AutomationControlled'],
    ignoreDefaultArgs: ['--enable-automation'],
  });
  const page = context.pages()[0] ?? (await context.newPage());

  const win = await page.evaluate(() => {
    const k = window.devicePixelRatio;
    const even = (n: number) => Math.floor((n * k) / 2) * 2;
    return { x: Math.max(0, even(screenX)), y: Math.max(0, even(screenY)), w: even(outerWidth), h: even(outerHeight) };
  });
  const out = path.resolve('screenshots/videos', `${new Date().toISOString().slice(0, 10)}-learning-tab.mp4`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const ffmpeg = spawn(process.env.FFMPEG ?? 'ffmpeg', [
    '-y', '-f', 'gdigrab', '-framerate', '10',
    '-offset_x', String(win.x), '-offset_y', String(win.y), '-video_size', `${win.w}x${win.h}`, '-i', 'desktop',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', out,
  ], { stdio: ['pipe', 'ignore', 'ignore'] });

  const closed = new Promise<void>((r) => context.once('close', () => r()));
  try {
    await new CheckoutFlow(page).arriveAtPayment({ userType: 'guest-existing-email', shipping: 'standard', region: 'AU', payment: 'credit-card' });
    await banner(page, process.env.LEARN_BANNER ?? 'Your turn — show the DevTools steps (Network tab, block/unblock dispatchorder, pay). Close this window when done.');
  } catch (err) {
    console.log(`[learning-tab] could not reach the payment step: ${(err as Error).message.split('\n')[0]}`);
  }
  console.log('[learning-tab] READY — waiting for the window to be closed');
  await closed;
  ffmpeg.stdin?.write('q');
  await new Promise((r) => ffmpeg.once('exit', r));
  console.log(`[learning-tab] video: ${out}`);
});
