import { type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { SseBroadcaster } from './sseBroadcaster';
import { killTree, spawnCli } from './procUtils';
// Shared with tests/pages/LoginPage.ts, tests/globalSetup.ts and
// tests/auth.setup.ts — do NOT re-derive the "signed in" rule here.
// This predicate is pure Node (fs + JSON), so it has no Playwright
// dependency and imports cleanly across the runner's separate tsconfig.
import { isSignedInFile, STAGING_ORIGIN, type StorageStateLike } from '../../tests/fixtures/authState';

export interface AuthStatus {
  signedIn: boolean;
  since?: string;
  running: boolean;
  /** Account the saved session belongs to. */
  email?: string;
  /** The store ends a sign-in after a day; logged-in tests then fail. */
  expired: boolean;
  /** The session belongs to the account the guest tests use. */
  isGuestAccount: boolean;
  /** The sign-in is waiting for the code from the email. */
  awaitingCode: boolean;
  progress: string[];
}

/** Which account a saved session is signed in as, and whether its login has run out. */
function readAccount(authFile: string): { email?: string; expired: boolean } {
  try {
    const state = JSON.parse(fs.readFileSync(authFile, 'utf8')) as StorageStateLike & {
      cookies?: { name: string; expires: number }[];
    };
    const login = state.cookies?.find((c) => c.name === 'enduser_session_id');
    const expired = !!login && login.expires > 0 && login.expires * 1000 < Date.now();
    const site = state.origins?.find((o) => o.origin === STAGING_ORIGIN);
    const info = site?.localStorage?.find((e) => e.name === 'customerInfo')?.value;
    const email = info ? JSON.parse(info).email : undefined;
    return { email: typeof email === 'string' && email ? email : undefined, expired };
  } catch {
    return { expired: false };
  }
}

type LogLevel = 'info' | 'warn' | 'error';
type Log = (level: LogLevel, message: string) => void;

/**
 * Manages the sign-in child process (a real Chrome window on the test
 * machine, driven by interactive-signin.ts or email-code-signin.ts) and
 * the on-disk auth file it produces.
 */
export class AuthSession {
  private child: ChildProcess | null = null;
  private codeFile: string | null = null;
  private awaitingCode = false;
  private progress: string[] = [];

  constructor(
    private readonly root: string,
    private readonly authFile: string,
    private readonly broadcaster: SseBroadcaster,
    private readonly log: Log,
  ) {}

  status(): AuthStatus {
    // File existence alone used to be treated as "signed in" — that let a
    // guest session (which still writes a valid-looking storageState file)
    // show a green "signed in" state in the UI. `since` intentionally still
    // reflects the file's mtime whenever it exists, signed-in or not, so
    // the UI can show "last attempt at …" even for a failed capture.
    const exists = fs.existsSync(this.authFile);
    const signedIn = exists && isSignedInFile(this.authFile);
    const since = exists ? fs.statSync(this.authFile).mtime.toISOString() : undefined;
    const { email, expired } = signedIn ? readAccount(this.authFile) : { email: undefined, expired: false };
    const guest = process.env.GUEST_EXISTING_EMAIL?.toLowerCase();
    return {
      signedIn,
      since,
      running: this.child !== null,
      email,
      expired,
      isGuestAccount: !!email && email.toLowerCase() === guest,
      awaitingCode: this.awaitingCode,
      progress: this.progress,
    };
  }

  /**
   * Open the sign-in window: with an email address, through the emailed
   * one-time code; without, by hand at the test machine. Returns false if a
   * sign-in is already in flight (caller should respond 409).
   */
  start(email?: string): boolean {
    if (this.child) return false;
    this.progress = [];
    this.awaitingCode = false;
    this.codeFile = email ? path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kwh-signin-')), 'code.txt') : null;
    const script =
      email && this.codeFile
        ? ['tests/scripts/email-code-signin.ts', email, this.codeFile]
        : ['tests/scripts/interactive-signin.ts'];

    this.broadcaster.broadcast({ type: 'auth-start', timestamp: Date.now() });
    this.log('info', 'Opening a real Chrome window for sign-in…');

    try {
      this.child = spawnCli(this.root, 'tsx', script, {
        env: { ...process.env, FORCE_COLOR: '0' },
      });
    } catch (err) {
      this.child = null;
      const message = err instanceof Error ? err.message : String(err);
      this.log('error', `Could not start sign-in: ${message}`);
      this.broadcaster.broadcast({
        type: 'auth-end',
        ok: false,
        error: message,
        timestamp: Date.now(),
      });
      return false;
    }

    // A spawn failure emits 'error', not 'exit'. Unhandled, it takes the
    // whole server down and every subsequent request dies on ECONNREFUSED.
    this.child.on('error', (err) => {
      this.child = null;
      this.log('error', `Sign-in process error: ${err.message}`);
      this.broadcaster.broadcast({
        type: 'auth-end',
        ok: false,
        error: err.message,
        timestamp: Date.now(),
      });
    });

    const forward = (level: 'info' | 'error') => (buf: Buffer) => {
      const text = buf.toString();
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line) continue;
        if (line.startsWith('CODE_REQUESTED')) this.awaitingCode = true;
        this.progress = [...this.progress.slice(-49), line];
        this.broadcaster.broadcast({ type: 'auth-progress', message: line, timestamp: Date.now() });
        if (level === 'error') console.error(line);
        else console.log(line);
      }
    };
    this.child.stdout?.on('data', forward('info'));
    this.child.stderr?.on('data', forward('error'));

    this.child.on('exit', (code) => {
      this.child = null;
      this.awaitingCode = false;
      // "File exists" used to count as success, which reported a green
      // check even when interactive-signin.ts captured (and, pre-fix,
      // would have saved) a guest session. The script itself now refuses
      // to write a non-signed-in capture, but this check stays defensive.
      const ok = code === 0 && isSignedInFile(this.authFile);
      this.broadcaster.broadcast({
        type: 'auth-end',
        ok,
        error: ok ? undefined : `Sign-in exited with code ${code}`,
        timestamp: Date.now(),
      });
      this.log(ok ? 'info' : 'error', ok ? '✓ Session saved.' : `Sign-in failed (code ${code}).`);
    });

    return true;
  }

  /** Hand the emailed code to the waiting sign-in. Returns false if none is waiting. */
  submitCode(code: string): boolean {
    if (!this.child || !this.awaitingCode || !this.codeFile) return false;
    this.awaitingCode = false;
    // Write then rename: the script reads the file the moment it appears.
    fs.writeFileSync(`${this.codeFile}.tmp`, code, { mode: 0o600 });
    fs.renameSync(`${this.codeFile}.tmp`, this.codeFile);
    return true;
  }

  /** Cancel an in-progress sign-in. Returns false if nothing was running. */
  cancel(): boolean {
    if (!this.child) return false;
    killTree(this.child, 'SIGTERM');
    return true;
  }
}
