import type { CatalogTest, TestRecord } from './types';

export const METHODS = [
  { value: 'credit-card', label: 'Credit Card' },
  { value: 'paypal', label: 'PayPal' },
  { value: 'afterpay', label: 'Afterpay' },
  { value: 'gpay', label: 'Google Pay' },
];

export const PROJECTS = [
  { value: 'chromium-desktop', label: 'Desktop Chrome', short: 'Desk' },
  { value: 'android-chrome', label: 'Android Chrome', short: 'Andr' },
  { value: 'safari-desktop', label: 'Desktop Safari', short: 'Saf' },
  { value: 'mobile-safari', label: 'iPhone Safari', short: 'iPh' },
];

export const SECTIONS: Record<string, string> = {
  1: 'Standard shipping',
  2: 'Express shipping',
  3: 'New Zealand',
  4: 'Singapore',
  5: 'Click & Collect',
  6: 'Discounts',
  7: 'Failed payment, then another method',
  8: 'Blocked order, then retry',
};

export const methodLabel = (v: string) => METHODS.find((m) => m.value === v)?.label ?? v;
export const projectLabel = (v: string) => PROJECTS.find((p) => p.value === v)?.label ?? v;
export const cellKey = (method: string, id: string, project: string) => `${method}|${id}|${project}`;

/** Reads a test's number and payment method from what the reporter sends. */
export function parseTest(fullTitle: string, file: string) {
  const title = fullTitle.split(' › ').pop() ?? fullTitle;
  return { title, testId: /^\d+\.\d+/.exec(title)?.[0] ?? '', method: /payments\/([a-z-]+)\//.exec(file)?.[1] ?? '' };
}

/** Name of a board row. Rows span payment methods, so the method is left out. */
export function rowLabel(id: string, tests: CatalogTest[]): string {
  const user = { 1: 'Logged-in', 2: 'New user', 3: 'Guest' }[id.split('.')[1]];
  if (Number(id[0]) <= 5 && user) return user;
  const named: Record<string, string> = {
    '6.1': 'Promo code',
    '6.2': 'Gift card',
    '6.3': 'Promo code and gift card',
    '7.1': 'First alternative',
    '7.2': 'Second alternative',
    '7.3': 'Third alternative',
    '8.1': 'Order blocked once',
  };
  return named[id] ?? tests.find((t) => t.id === id)?.title.replace(`${id} `, '') ?? id;
}

export const isFailed = (t: TestRecord) => t.status === 'failed' || t.status === 'timedOut' || t.status === 'interrupted';

export function duration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
}
