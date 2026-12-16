import path from 'node:path';
import * as dotenv from 'dotenv';
import express from 'express';
import { SseBroadcaster } from './sseBroadcaster';
import { AuthSession } from './authSession';
import { PlaywrightRunner } from './playwrightRunner';
import { canSuspend, isWindows } from './procUtils';
import { parseStartOptions } from './scopeArgs';
import { isLoopback, requirePassword, sameOriginOnly } from './access';
import { Uploader } from './uploader';
import { listEvidence, loadCatalog, type CatalogTest } from './catalog';

const ROOT = path.resolve(__dirname, '..', '..');
// Unlike playwright.config.ts / interactive-signin.ts, nothing in the
// runner server's own import graph used to load the root .env — so
// STAGING_URL (read by tests/fixtures/authState.ts, imported below via
// AuthSession) could silently stay unset here even when the Playwright
// side had it configured. authState.ts now loads it itself too (so it's
// correct no matter who imports it), but loading it here as well, at
// the true process entry point, means this is never dependent on import
// order inside this file staying the way it is today.
dotenv.config({ path: path.join(ROOT, '.env') });

const PORT = Number(process.env.RUNNER_PORT ?? 3001);
const HOST = process.env.RUNNER_HOST || '127.0.0.1';
const PASSWORD = process.env.RUNNER_PASSWORD ?? '';
const SCREENSHOTS = path.join(ROOT, 'screenshots');
const AUTH_FILE = path.join(ROOT, 'tests', '.auth', 'user.json');

// This server places orders and holds a signed-in session, so it is only
// reachable from other machines once a password protects it.
if (!isLoopback(HOST) && PASSWORD.length < 12) {
  console.error('✗ Set RUNNER_PASSWORD (12 characters or more) before opening the dashboard to other machines.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.get('/api/health', (_req, res) => {
  res.json({ status: runner.isRunning() ? 'running' : 'idle' });
});
if (PASSWORD) app.use(requirePassword(PASSWORD));
app.use(sameOriginOnly);
app.use(express.json());

const broadcaster = new SseBroadcaster();

/** Log to console AND to every connected SSE client. */
function log(level: 'info' | 'warn' | 'error', message: string): void {
  broadcaster.broadcast({ type: 'log', level, message, timestamp: Date.now() });
  const line = `[${level}] ${message}`;
  if (level === 'error') console.error(line);
  else console.log(line);
}

const uploader = new Uploader(SCREENSHOTS, process.env.UPLOAD_URL ?? '', process.env.UPLOAD_SECRET ?? '', (ev) => {
  broadcaster.broadcast(ev);
  if (ev.state === 'failed') log('error', `Upload of ${ev.key} failed: ${ev.error}`);
});
const runner = new PlaywrightRunner(ROOT, broadcaster, log, (test, startedAt) => void uploader.add(test, startedAt));
const auth = new AuthSession(ROOT, AUTH_FILE, broadcaster, log);

// ---------- SSE ----------
app.get('/events', (req, res) => {
  broadcaster.register(req, res);
});

// ---------- Playwright ----------
app.post('/api/start', (req, res) => {
  const account = auth.status();
  if (account.running) return res.status(409).json({ error: 'Finish or cancel the sign-in first.' });
  if (!account.signedIn) return res.status(409).json({ error: 'Sign in to the store first.' });
  let opts;
  try {
    opts = parseStartOptions(req.body);
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
  if (opts.upload && !uploader.enabled) return res.status(400).json({ error: 'Uploading is not set up yet.' });
  if (!runner.start(opts, account.email)) {
    return res.status(409).json({ error: 'A run is already in progress.' });
  }
  res.json({ ok: true });
});

app.post('/api/stop', (_req, res) => {
  if (!runner.stop()) return res.status(409).json({ error: 'No run in progress' });
  res.json({ ok: true });
});

for (const [route, paused] of [['/api/pause', true], ['/api/resume', false]] as const) {
  app.post(route, (_req, res) => {
    const error = runner.setPaused(paused);
    if (error) return res.status(canSuspend ? 409 : 501).json({ error });
    res.json({ ok: true });
  });
}

// ---------- Tests and evidence ----------
let catalog: Promise<CatalogTest[]> | null = null;
app.get('/api/catalog', async (_req, res) => {
  catalog ??= loadCatalog(ROOT);
  try {
    res.json({ tests: await catalog, canPause: canSuspend, canUpload: uploader.enabled });
  } catch (err) {
    catalog = null; // try again on the next request
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get('/api/evidence', (_req, res) => {
  res.json(listEvidence(SCREENSHOTS));
});

app.post('/api/upload', (req, res) => {
  if (!uploader.enabled) return res.status(400).json({ error: 'Uploading is not set up yet.' });
  let target;
  try {
    const { methods, projects, ids } = parseStartOptions(req.body);
    target = { method: methods[0], project: projects[0], id: ids[0] };
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
  void uploader.add(target);
  res.json({ ok: true });
});

app.use('/evidence', express.static(SCREENSHOTS, { index: false }));
// Failure screenshots only: the same folders also hold traces and reports.
app.use('/failures', (req, res, next) => {
  if (/\.png$/i.test(req.path)) return next();
  res.sendStatus(404);
});
app.use('/failures', express.static(path.join(ROOT, 'test-results'), { index: false }));

// ---------- Auth ----------
app.get('/api/auth-status', (_req, res) => {
  res.json(auth.status());
});

app.post('/api/auth-setup', (req, res) => {
  const email: unknown = req.body?.email;
  if (email !== undefined && (typeof email !== 'string' || !/^[^\s@-][^\s@]*@[^\s@]+\.[^\s@]+$/.test(email))) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (runner.isRunning()) return res.status(409).json({ error: 'Wait for the run to finish, or stop it.' });
  if (!auth.start(email as string | undefined)) {
    return res.status(409).json({ error: 'Sign-in already in progress' });
  }
  res.json({ ok: true });
});

app.post('/api/auth-code', (req, res) => {
  const code = String(req.body?.code ?? '').trim();
  if (!/^[A-Za-z0-9]{4,10}$/.test(code)) return res.status(400).json({ error: 'Enter the code from the email.' });
  if (!auth.submitCode(code)) return res.status(409).json({ error: 'No sign-in is waiting for a code.' });
  res.json({ ok: true });
});

app.post('/api/auth-cancel', (_req, res) => {
  if (!auth.cancel()) {
    return res.status(409).json({ error: 'No sign-in in progress' });
  }
  res.json({ ok: true });
});

// ---------- Built dashboard ----------
app.use(express.static(path.resolve(__dirname, '..', 'dist')));

// ---------- Boot ----------
// Last-resort net: a stray child-process 'error' used to kill the server
// outright, which surfaced in the UI only as ECONNREFUSED on every poll.
// Log it loudly and keep serving.
process.on('uncaughtException', (err) => {
  log('error', `Uncaught server exception (recovered): ${err.message}`);
  console.error(err);
});

const server = app.listen(PORT, HOST, () => {
  console.log(`▶ Dashboard server on http://${HOST}:${PORT}${PASSWORD ? ' (password on)' : ''}`);
});

// A failed listen must stay fatal — recovering from it would leave a
// server process alive with no listener, so the UI would keep failing
// with ECONNREFUSED while the log claimed everything was fine.
server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `✗ Port ${PORT} is already in use — an older runner is probably still alive.\n` +
        (isWindows
          ? `  Find it:  netstat -ano | findstr :${PORT}\n  Kill it:  taskkill /PID <pid> /T /F`
          : `  Find it:  lsof -ti tcp:${PORT}\n  Kill it:  kill -9 $(lsof -ti tcp:${PORT})`),
    );
  } else {
    console.error(`✗ Runner server failed to start: ${err.message}`);
  }
  process.exit(1);
});

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, () => {
    runner.terminate();
    process.exit(0);
  });
}
