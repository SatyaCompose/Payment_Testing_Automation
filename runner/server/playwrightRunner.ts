import { execSync, type ChildProcess } from 'node:child_process';
import type { SseBroadcaster } from './sseBroadcaster';
import { buildPhases, type Phase, type StartOptions } from './scopeArgs';
import { handleLine } from './lineParser';
import { parseTest } from '../src/labels';
import type { UploadTarget } from './uploader';
import { canSuspend, isWindows, killTree, spawnCli } from './procUtils';

type LogLevel = 'info' | 'warn' | 'error';
type Log = (level: LogLevel, message: string) => void;

/** A full checkout regularly needs more than the suite's 3-minute default. */
const MIN_TEST_TIMEOUT_MS = 300_000;

/** Kill any zombie Playwright workers from previous sessions (paused,
 *  orphaned by tsx-watch restarts, etc.).
 *
 *  POSIX only. The Windows equivalent would have to match on node.exe,
 *  which is indistinguishable from this server's own process — killing
 *  those would take the runner down with them. Windows relies on the
 *  taskkill /T teardown in killTree instead. */
function killZombieWorkers(): void {
  if (isWindows) return;
  try {
    execSync(
      "ps -A -o pid,stat,command | awk '($2 ~ /^T/ || $0 ~ /workerProcessEntry/) && $0 !~ /awk/ { print $1 }' | while read pid; do kill -CONT $pid 2>/dev/null; kill -TERM $pid 2>/dev/null; done",
      { stdio: 'ignore' },
    );
  } catch {}
}

/**
 * Owns a dashboard run: one or two Playwright processes back to back (see
 * buildPhases), reported to the UI as a single run. The run-start / run-end
 * events come from here, not from the reporter, so a process that dies
 * before its first test still ends the run on screen.
 */
export class PlaywrightRunner {
  private child: ChildProcess | null = null;
  private running = false;
  private stopping = false;
  private paused = false;
  private upload = false;
  private readonly started = new Map<string, UploadTarget & { at: number }>();

  constructor(
    private readonly root: string,
    private readonly broadcaster: SseBroadcaster,
    private readonly log: Log,
    private readonly onPassed: (test: UploadTarget, startedAt: number) => void,
  ) {}

  isRunning(): boolean {
    return this.running;
  }

  /** Returns false if a run is already in progress. */
  start(opts: StartOptions, accountEmail?: string): boolean {
    if (this.running) return false;
    killZombieWorkers();
    this.running = true;
    this.stopping = false;
    this.paused = false;
    this.upload = opts.upload;
    this.started.clear();

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      UI_REPORTER: '1',
      FORCE_COLOR: '0',
      BASE_TIMEOUT_MS: String(Math.max(Number(process.env.BASE_TIMEOUT_MS) || 0, MIN_TEST_TIMEOUT_MS)),
      RECORD_VIDEO: opts.recordVideo ? '1' : '0',
      FORCE_RERUN: opts.skipDone ? '0' : '1',
      GPAY_MODE: opts.gpayManual ? 'manual' : 'off',
      RUN_SLOW_MO_MS: String(opts.slowMoMs),
      // Logged-in tests must use the account the saved session belongs to,
      // whatever .env says, or they check out under the wrong email.
      ...(accountEmail ? { TEST_USER_EMAIL: accountEmail } : {}),
    };
    this.broadcaster.broadcast({
      type: 'run-start',
      scope: { projects: opts.projects, methods: opts.methods, ids: opts.ids },
      timestamp: Date.now(),
    });
    this.runPhase(buildPhases(opts), 0, env);
    return true;
  }

  private runPhase(phases: Phase[], index: number, env: NodeJS.ProcessEnv): void {
    const phase = phases[index];
    this.log('info', `▶ ${phase.label}`);
    let done = false;
    const next = () => {
      if (done) return; // 'error' and 'close' can both fire
      done = true;
      this.child = null;
      if (!this.stopping && index + 1 < phases.length) return this.runPhase(phases, index + 1, env);
      this.running = false;
      this.paused = false;
      this.broadcaster.broadcast({ type: this.stopping ? 'stopped' : 'run-end', timestamp: Date.now() });
    };

    let child: ChildProcess;
    try {
      child = spawnCli(this.root, 'playwright', phase.args, { env });
    } catch (err) {
      this.log('error', `Could not start Playwright: ${err instanceof Error ? err.message : String(err)}`);
      return next();
    }
    this.child = child;

    const handlers = { broadcast: (p: unknown) => this.forward(p), log: this.log };
    let buffer = '';
    child.stdout?.setEncoding('utf8');
    child.stdout?.on('data', (text: string) => {
      const lines = (buffer + text).split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) handleLine(line, handlers);
    });
    child.stderr?.on('data', (buf) => {
      const text = buf.toString().trim();
      if (text) this.log('warn', text.split('\n').slice(-3).join(' · '));
    });
    child.on('error', (err) => {
      this.log('error', `Playwright process error: ${err.message}`);
      next();
    });
    child.on('close', (code) => {
      this.log('info', this.stopping ? 'Playwright stopped' : `Playwright exited with code ${code}`);
      next();
    });
  }

  /** Reporter events, minus each process's own start and end. */
  private forward(payload: unknown): void {
    const ev = payload as { type?: string; id: string; title: string; file: string; project: string; status?: string; timestamp: number };
    if (ev.type === 'run-start' || ev.type === 'run-end') return;
    this.broadcaster.broadcast(payload);
    if (ev.type === 'test-start') {
      const { testId, method } = parseTest(ev.title, ev.file);
      this.started.set(ev.id, { id: testId, method, project: ev.project, at: ev.timestamp });
    }
    const test = this.started.get(ev.id);
    if (this.upload && test && ev.type === 'test-end' && ev.status === 'passed') this.onPassed(test, test.at);
  }

  /** Stop the run. Returns false if nothing was running. */
  stop(): boolean {
    if (!this.running || !this.child) return false;
    const child = this.child;
    this.stopping = true;
    // A SIGSTOP'd process can't handle SIGTERM, so always continue it first.
    killTree(child, 'SIGCONT');
    this.log('warn', 'Stop requested');
    killTree(child, 'SIGTERM');
    setTimeout(() => {
      if (this.child === child) {
        this.log('warn', 'Playwright did not exit within 3s — killing it');
        killTree(child, 'SIGKILL');
      }
    }, 3000);
    return true;
  }

  /** Freeze or continue the run. Returns an error message, or undefined on success. */
  setPaused(paused: boolean): string | undefined {
    if (!canSuspend) return 'Pausing is not possible on Windows. Stop the run instead.';
    if (!this.running || !this.child) return 'No run in progress';
    if (this.paused === paused) return undefined;
    if (!killTree(this.child, paused ? 'SIGSTOP' : 'SIGCONT')) return 'Could not signal the test processes';
    this.paused = paused;
    this.broadcaster.broadcast({ type: 'paused', paused, timestamp: Date.now() });
    return undefined;
  }

  /** Forceful shutdown for process-exit handlers. Does not clean up state. */
  terminate(): void {
    if (this.child) killTree(this.child, 'SIGTERM');
  }
}
