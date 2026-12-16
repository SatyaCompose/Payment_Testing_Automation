export type TestStatus = 'running' | 'passed' | 'failed' | 'skipped' | 'timedOut' | 'interrupted';
export type RunStatus = 'idle' | 'running' | 'stopped' | 'completed';

export interface Scope {
  methods: string[];
  projects: string[];
  ids: string[];
}

export interface StartOptions extends Scope {
  recordVideo: boolean;
  workers: number;
  slowMoMs: number;
  gpayManual: boolean;
  skipDone: boolean;
  upload: boolean;
}

export interface TestRecord {
  /** Playwright's own id; `testId` is the "1.1" number. */
  id: string;
  testId: string;
  method: string;
  project: string;
  title: string;
  status: TestStatus;
  startedAt: number;
  durationMs?: number;
  /** Failure message, or the reason it was skipped. */
  error?: string;
  failureShot?: string;
}

export interface Upload {
  state: 'sending' | 'done' | 'failed';
  error?: string;
}

export interface LogLine {
  ts: number;
  level: string;
  msg: string;
}

export interface Run {
  status: RunStatus;
  startedAt?: number;
  endedAt?: number;
  paused: boolean;
  scope?: Scope;
  tests: TestRecord[];
  logs: LogLine[];
  /** By board cell. */
  uploads: Record<string, Upload>;
}

export type UiEvent = { timestamp: number } & (
  | { type: 'hello' }
  | { type: 'run-start'; scope: Scope }
  | { type: 'test-start'; id: string; title: string; file: string; project: string }
  | {
      type: 'test-end';
      id: string;
      status: Exclude<TestStatus, 'running'>;
      durationMs: number;
      error?: string;
      failureShot?: string;
    }
  | ({ type: 'upload'; key: string } & Upload)
  | { type: 'run-end' }
  | { type: 'stopped' }
  | { type: 'paused'; paused: boolean }
  | { type: 'log'; level: string; message: string }
  | { type: 'auth-start' | 'auth-progress' }
  | { type: 'auth-end'; ok: boolean; error?: string }
);

export interface CatalogTest {
  id: string;
  method: string;
  title: string;
}

export interface Evidence {
  id: string;
  method: string;
  project: string;
  screenshots: string[];
  video?: string;
  takenAt: number;
}

export interface Account {
  signedIn: boolean;
  since?: string;
  running: boolean;
  email?: string;
  expired: boolean;
  isGuestAccount: boolean;
  awaitingCode: boolean;
  progress: string[];
}
