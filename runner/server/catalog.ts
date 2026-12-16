import fs from 'node:fs';
import path from 'node:path';
import { spawnCli } from './procUtils';

export interface CatalogTest {
  id: string;
  method: string;
  title: string;
}

interface JsonSuite {
  file: string;
  specs?: { title: string }[];
  suites?: JsonSuite[];
}

/** Reads the tests from the suite itself, so the board can never list a stale set. */
export function loadCatalog(root: string): Promise<CatalogTest[]> {
  return new Promise((resolve, reject) => {
    const child = spawnCli(root, 'playwright', ['test', '--list', '--reporter=json', '--project=chromium-desktop'], {
      env: { ...process.env, FORCE_COLOR: '0', UI_REPORTER: '0' },
    });
    let out = '';
    child.stdout?.setEncoding('utf8').on('data', (t: string) => (out += t));
    child.stderr?.resume();
    child.on('error', reject);
    child.on('close', () => {
      try {
        resolve(parseCatalog(JSON.parse(out.slice(out.indexOf('{'))).suites));
      } catch {
        reject(new Error('Could not read the test list from Playwright'));
      }
    });
  });
}

function parseCatalog(suites: JsonSuite[]): CatalogTest[] {
  const tests: CatalogTest[] = [];
  const walk = (suite: JsonSuite, method: string) => {
    for (const spec of suite.specs ?? []) {
      const id = /^\d+\.\d+/.exec(spec.title)?.[0];
      if (id) tests.push({ id, method, title: spec.title });
    }
    for (const child of suite.suites ?? []) walk(child, method);
  };
  for (const file of suites) {
    const method = /payments[\\/]([a-z-]+)[\\/]/.exec(file.file)?.[1];
    if (method) walk(file, method);
  }
  return tests;
}

export interface Evidence {
  id: string;
  method: string;
  project: string;
  screenshots: string[];
  video?: string;
  takenAt: number;
}

const METHOD_BY_SLUG: Record<string, string> = { cc: 'credit-card', pp: 'paypal', ap: 'afterpay', gp: 'gpay' };
const PROJECT = '(chromium-desktop|android-chrome|safari-desktop|mobile-safari)';

/** Confirmation screenshots and recordings currently on disk. */
export function listEvidence(dir: string): Evidence[] {
  const found = new Map<string, Evidence>();
  const entry = (id: string, slug: string, project: string) => {
    const key = `${id}|${slug}|${project}`;
    const existing = found.get(key);
    if (existing) return existing;
    const created: Evidence = { id, method: METHOD_BY_SLUG[slug], project, screenshots: [], takenAt: 0 };
    found.set(key, created);
    return created;
  };
  const read = (d: string) => (fs.existsSync(d) ? fs.readdirSync(d).sort() : []);
  const url = (file: string, ...parts: string[]) => {
    const taken = fs.statSync(file).mtimeMs;
    return { taken, href: `/evidence/${parts.map(encodeURIComponent).join('/')}?v=${Math.floor(taken)}` };
  };

  for (const folder of read(dir)) {
    const f = /^(\d+\.\d+)-(cc|pp|ap|gp)-/.exec(folder);
    if (!f) continue;
    for (const file of read(path.join(dir, folder))) {
      const project = new RegExp(`^${PROJECT}-.+\\.png$`).exec(file)?.[1];
      if (!project) continue;
      const e = entry(f[1], f[2], project);
      const { taken, href } = url(path.join(dir, folder, file), folder, file);
      e.screenshots.push(href);
      e.takenAt = Math.max(e.takenAt, taken);
    }
  }
  for (const file of read(path.join(dir, 'videos'))) {
    // Names start with the date, so in sorted order the newest one wins.
    const v = new RegExp(`^\\d{4}-\\d\\d-\\d\\d-(\\d+\\.\\d+)-(cc|pp|ap|gp)-${PROJECT}\\.webm$`).exec(file);
    if (!v) continue;
    const e = entry(v[1], v[2], v[3]);
    const { taken, href } = url(path.join(dir, 'videos', file), 'videos', file);
    e.video = href;
    e.takenAt = Math.max(e.takenAt, taken);
  }
  return [...found.values()];
}
