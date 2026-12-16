import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import express from 'express';
import { requirePassword, sameOriginOnly } from './access';
import { loadCatalog } from './catalog';
import { resolveCli } from './procUtils';
import { buildPhases, METHODS, parseStartOptions, PROJECTS } from './scopeArgs';
import { SseBroadcaster } from './sseBroadcaster';
import { Uploader, type UploadEvent } from './uploader';

const ROOT = path.resolve(__dirname, '..', '..');
const base = { projects: ['chromium-desktop'], methods: ['credit-card'], ids: ['1.1'] };

/** The tests Playwright itself would run for these options, phase by phase. */
function selected(body: object): string[][] {
  return buildPhases(parseStartOptions(body)).map(({ args }) => {
    const out = execFileSync(process.execPath, [resolveCli(ROOT, 'playwright'), ...args, '--list', '--reporter=list'], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    return out.split('\n').filter((l) => l.includes(' › ')).map((l) => l.trim());
  });
}

test('every scenario can be started, each exactly once, logged-in ones on their own', async () => {
  const catalog = await loadCatalog(ROOT);
  const ids = [...new Set(catalog.map((t) => t.id))];
  const [others, loggedIn] = selected({ projects: PROJECTS, methods: METHODS, ids, workers: 3 });
  assert.ok(catalog.length > 0);
  assert.equal(others.length + loggedIn.length, catalog.length * PROJECTS.length);
  assert.ok(loggedIn.length > 0 && loggedIn.every((t) => t.includes('Logged-in')));
  assert.ok(others.every((t) => !t.includes('Logged-in')));
});

test('one method or one test id selects only its own tests', async () => {
  const catalog = await loadCatalog(ROOT);
  const ids = [...new Set(catalog.map((t) => t.id))];
  for (const method of METHODS) {
    const [all] = selected({ projects: ['android-chrome'], methods: [method], ids, workers: 1 });
    assert.equal(all.length, catalog.filter((t) => t.method === method).length, method);
  }
  for (const id of ids) {
    const [one] = selected({ projects: ['android-chrome'], methods: METHODS, ids: [id], workers: 1 });
    assert.equal(one.length, catalog.filter((t) => t.id === id).length, id);
  }
});

test('start options are validated', () => {
  assert.throws(() => parseStartOptions({ ...base, ids: [] }), /at least one test/);
  assert.throws(() => parseStartOptions({ ...base, ids: ['1.1|.*'] }), /Unknown test/);
  assert.throws(() => parseStartOptions({ ...base, projects: ['--config=x'] }), /Unknown device/);
  assert.throws(() => parseStartOptions({ ...base, methods: ['../..'] }), /Unknown payment method/);
  assert.equal(parseStartOptions({ ...base, workers: 99 }).workers, 6);
  assert.equal(parseStartOptions({ ...base, workers: 3, gpayManual: true }).workers, 1);
});

test('a new viewer gets the current run replayed, without the previous one', () => {
  const b = new SseBroadcaster();
  b.broadcast({ type: 'log', message: 'old run' });
  b.broadcast({ type: 'run-start' });
  for (let i = 0; i < 600; i++) b.broadcast({ type: 'log', message: String(i) });
  b.broadcast({ type: 'test-start', id: 'a' });
  let sent = '';
  b.register(
    { on: (_: string, close: () => void) => setImmediate(close) } as never,
    { set() {}, flushHeaders() {}, write: (s: string) => (sent += s) } as never,
  );
  assert.ok(sent.startsWith('data: {"type":"hello"}\n\ndata: {"type":"run-start"}'));
  assert.ok(!sent.includes('old run') && sent.includes('test-start'));
  assert.equal(sent.match(/"log"/g)?.length, 500);
});

test('the password and the cross-site guard hold', async () => {
  const app = express();
  app.use(requirePassword('correct horse battery'), sameOriginOnly);
  app.all('/', (_req, res) => void res.send('in'));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
  const login = (pw: string) => ({ authorization: `Basic ${Buffer.from(`x:${pw}`).toString('base64')}` });
  const status = async (init?: RequestInit) => (await fetch(url, init)).status;
  try {
    assert.equal(await status(), 401);
    assert.equal(await status({ headers: login('wrong') }), 401);
    assert.equal(await status({ headers: { authorization: 'Basic' } }), 401);
    const ok = login('correct horse battery');
    assert.equal(await status({ headers: ok }), 200);
    assert.equal(await status({ method: 'POST', headers: { ...ok, origin: 'https://evil.example' } }), 403);
    assert.equal(await status({ method: 'POST', headers: { ...ok, origin: 'null' } }), 403);
  } finally {
    server.close();
  }
});

test('an upload sends this run\'s files, and reports a refusal', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kwh-upload-'));
  fs.mkdirSync(path.join(dir, '1.1-cc-au-standard-logged-in'));
  fs.mkdirSync(path.join(dir, 'videos'));
  fs.writeFileSync(path.join(dir, '1.1-cc-au-standard-logged-in', 'chromium-desktop-order-confirmation.png'), 'shot');
  const video = path.join(dir, 'videos', '2026-12-16-1.1-cc-chromium-desktop.webm');
  fs.writeFileSync(video, 'film');
  fs.utimesSync(video, 1000, 1000); // left over from an earlier run
  const got: { secret: string; name: string; screenshot: { data: string }; video?: unknown }[] = [];
  const server = http.createServer((req, res) => {
    // Like Google: the script runs, then a redirect leads to its answer.
    if (req.method === 'GET') return void res.end(got.at(-1)?.secret === 'right' ? '{"ok":true}' : '{"ok":false,"error":"wrong secret"}');
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      got.push(JSON.parse(body));
      res.writeHead(302, { location: '/answer' }).end();
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
  const cell = { method: 'credit-card', id: '1.1', project: 'chromium-desktop' };
  const run = async (secret: string, target: typeof cell, since: number) => {
    const events: UploadEvent[] = [];
    await new Uploader(dir, url, secret, (e) => events.push(e)).add(target, since);
    return events.map((e) => e.error ?? e.state);
  };
  try {
    assert.deepEqual(await run('right', cell, Date.now() - 60_000), ['sending', 'done']);
    assert.equal(got[0].name, '1.1 Credit Card, Desktop Chrome');
    assert.equal(Buffer.from(got[0].screenshot.data, 'base64').toString(), 'shot');
    assert.equal(got[0].video, undefined);
    await run('right', cell, 0);
    assert.ok(got[1].video);
    assert.deepEqual(await run('bad', cell, 0), ['sending', 'wrong secret']);
    assert.deepEqual(await run('right', { ...cell, id: '1.2' }, 0), ['sending', 'There is no new screenshot to upload.']);
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true });
  }
});
