import * as fs from 'fs';
import * as path from 'path';
import type { Page, TestInfo } from '@playwright/test';
import { screenshotsRoot } from '../../utils/runTimestamp';

export interface NetRow {
  time: string;
  method: string;
  status: number;
  name: string;
}

// Checkout calls worth showing as evidence: order creation, payment
// authorise/reversal, Riskified decisions and the Riskified browser beacon.
const WATCH = /frontastic\/action\/(checkout\/(dispatchorder|orderstatus|riskified\w*)|ct-payment-extension\/)|riskified\.com/i;

/** Starts recording watched responses on this page; returns the live list. */
export function recordCheckoutNetwork(page: Page): NetRow[] {
  const rows: NetRow[] = [];
  page.on('response', (r) => {
    const url = r.url();
    if (!WATCH.test(url)) return;
    rows.push({
      time: new Date().toISOString().slice(11, 19),
      method: r.request().method(),
      status: r.status(),
      name: url.replace(/^https?:\/\/[^/]+/, '').replace(/^\/frontastic\/action\//, ''),
    });
  });
  return rows;
}

/**
 * DevTools can't be screenshotted from a test, so render the recorded calls as
 * a Network-panel-style table in a throwaway tab and screenshot that. The test
 * page is brought back to front afterwards (Google Pay refuses background tabs).
 */
export async function captureNetworkScreenshot(
  page: Page,
  rows: NetRow[],
  title: string,
  testId: string,
  fileSuffix: string,
  testInfo: TestInfo,
): Promise<string> {
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
  const body = rows
    .map((r) => {
      const cls = r.status >= 400 ? 'bad' : r.status >= 200 && r.status < 300 ? 'ok' : '';
      return `<tr class="${cls}"><td>${r.time}</td><td>${r.method}</td><td>${r.status}</td><td>${esc(r.name)}</td></tr>`;
    })
    .join('');
  const html = `<!doctype html><html><body style="font:13px Segoe UI,Arial,sans-serif;margin:16px">
<h3 style="margin:0 0 8px">${esc(title)}</h3>
<table style="border-collapse:collapse;width:100%">
<thead><tr style="background:#f1f3f4;text-align:left"><th>Time</th><th>Method</th><th>Status</th><th>Name</th></tr></thead>
<tbody>${body}</tbody></table>
<style>td,th{border-bottom:1px solid #e0e0e0;padding:4px 8px;white-space:nowrap}
tr.bad td{color:#d93025;background:#fce8e6} tr.ok td:nth-child(3){color:#188038;font-weight:600}</style>
</body></html>`;
  const dir = path.join(screenshotsRoot(), testId);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${testInfo.project.name}-${fileSuffix}.png`);
  const tab = await page.context().newPage();
  await tab.setContent(html);
  await tab.screenshot({ path: file, fullPage: true });
  await tab.close();
  await page.bringToFront();
  await testInfo.attach(fileSuffix, { path: file, contentType: 'image/png' });
  return file;
}

/** Waits for the site's "… payment declined" message, for flows where the buyer acts first. */
export async function waitForPaymentDeclined(page: Page, timeoutMs: number): Promise<void> {
  await page
    .getByText(/payment declined\. please select an alternative payment method/i)
    .waitFor({ state: 'visible', timeout: timeoutMs });
}
