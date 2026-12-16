export const PROJECTS = ['chromium-desktop', 'android-chrome', 'safari-desktop', 'mobile-safari'] as const;
export const METHODS = ['credit-card', 'paypal', 'afterpay', 'gpay'] as const;

export interface StartOptions {
  projects: string[];
  methods: string[];
  /** Test ids such as "2.3". */
  ids: string[];
  recordVideo: boolean;
  workers: number;
  slowMoMs: number;
  /** Someone is at the test machine to click Pay in Google's popup. */
  gpayManual: boolean;
  /** Leave out tests that already have a confirmation screenshot. */
  skipDone: boolean;
  /** Send each passed test's evidence to Drive and the Doc. */
  upload: boolean;
}

/** One Playwright invocation. A run is one or two of these, in order. */
export interface Phase {
  label: string;
  args: string[];
}

function pick(value: unknown, name: string, valid: (v: string) => boolean): string[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`Choose at least one ${name}.`);
  const bad = value.find((v) => typeof v !== 'string' || !valid(v));
  if (bad !== undefined) throw new Error(`Unknown ${name}: ${String(bad)}`);
  return [...new Set(value as string[])];
}

function clamp(value: unknown, min: number, max: number): number {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
}

/** Validates an untrusted request body. Throws with a message fit to show the user. */
export function parseStartOptions(body: unknown): StartOptions {
  const b = (body ?? {}) as Record<string, unknown>;
  const gpayManual = b.gpayManual === true;
  return {
    projects: pick(b.projects, 'device', (v) => (PROJECTS as readonly string[]).includes(v)),
    methods: pick(b.methods, 'payment method', (v) => (METHODS as readonly string[]).includes(v)),
    ids: pick(b.ids, 'test', (v) => /^\d+\.\d+$/.test(v)),
    recordVideo: b.recordVideo === true,
    // Google Pay's sheet only opens in the front window, so one at a time.
    workers: gpayManual ? 1 : clamp(b.workers, 1, 6),
    slowMoMs: clamp(b.slowMoMs, 0, 1000),
    gpayManual,
    skipDone: b.skipDone === true,
    upload: b.upload === true,
  };
}

/**
 * Logged-in tests share one account and its cart, so they never run side by
 * side: with several workers they get a second, one-at-a-time phase.
 */
export function buildPhases(opts: StartOptions): Phase[] {
  const ids = `\\b(${opts.ids.map((id) => id.replace('.', '\\.')).join('|')})`;
  const phase = (n: number, label: string, extra: string[]): Phase => ({
    label,
    args: [
      'test',
      ...opts.methods.map((m) => `tests/payments/${m}/`),
      ...opts.projects.map((p) => `--project=${p}`),
      '--headed',
      '--pass-with-no-tests',
      // Own folder each: Playwright empties its output folder on start, which
      // would delete the first phase's failure screenshots.
      `--output=test-results/dashboard-${n}`,
      ...extra,
    ],
  });
  if (opts.workers === 1) return [phase(1, 'All tests, one at a time', ['--workers=1', `--grep=${ids}\\b`])];
  return [
    phase(1, `Guest and new-user tests, ${opts.workers} at a time`, [
      `--workers=${opts.workers}`,
      '--fully-parallel',
      `--grep=${ids}\\b`,
      '--grep-invert=Logged-in',
    ]),
    phase(2, 'Logged-in tests, one at a time', ['--workers=1', `--grep=${ids} Logged-in`]),
  ];
}
