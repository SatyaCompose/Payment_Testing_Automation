import { useCallback, useEffect, useReducer, useState } from 'react';
import { parseTest } from '../labels';
import type { Account, CatalogTest, Evidence, Run, StartOptions, UiEvent } from '../types';

const IDLE: Run = { status: 'idle', paused: false, tests: [], logs: [], uploads: {} };

export function reduceRun(run: Run, ev: UiEvent): Run {
  switch (ev.type) {
    case 'hello': // a new connection: the server now replays the current run
      return IDLE;
    case 'run-start':
      return { ...IDLE, status: 'running', startedAt: ev.timestamp, scope: ev.scope };
    case 'test-start': {
      const record = {
        id: ev.id,
        ...parseTest(ev.title, ev.file),
        project: ev.project,
        status: 'running' as const,
        startedAt: ev.timestamp,
      };
      // A retry starts the same test again and replaces its first attempt.
      return { ...run, tests: [...run.tests.filter((t) => t.id !== ev.id), record] };
    }
    case 'test-end':
      return {
        ...run,
        tests: run.tests.map((t) =>
          t.id === ev.id
            ? { ...t, status: ev.status, durationMs: ev.durationMs, error: ev.error, failureShot: ev.failureShot }
            : t,
        ),
      };
    case 'upload':
      return { ...run, uploads: { ...run.uploads, [ev.key]: { state: ev.state, error: ev.error } } };
    case 'paused':
      return { ...run, paused: ev.paused };
    case 'run-end':
    case 'stopped':
      return {
        ...run,
        status: ev.type === 'stopped' ? 'stopped' : 'completed',
        paused: false,
        endedAt: ev.timestamp,
        // A stopped process never reports the tests it was in the middle of.
        tests: run.tests.map((t) => (t.status === 'running' ? { ...t, status: 'interrupted' } : t)),
      };
    case 'log':
      return { ...run, logs: [...run.logs.slice(-499), { ts: ev.timestamp, level: ev.level, msg: ev.message }] };
    default:
      return run;
  }
}

async function request<T>(url: string, body?: object): Promise<T> {
  const res = await fetch(
    url,
    body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `The server answered ${res.status}.`);
  return data;
}

export function useTestStream() {
  const [run, dispatch] = useReducer(reduceRun, IDLE);
  const [connected, setConnected] = useState(true);
  const [account, setAccount] = useState<Account | null>(null);
  const [catalog, setCatalog] = useState<CatalogTest[] | null>(null);
  const [canPause, setCanPause] = useState(false);
  const [canUpload, setCanUpload] = useState(false);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [error, setError] = useState('');

  /** Runs a request and shows its error, if any, to the user. */
  const attempt = useCallback(async (work: () => Promise<unknown>) => {
    try {
      setError('');
      await work();
    } catch (err) {
      setError(err instanceof TypeError ? 'Cannot reach the dashboard server.' : (err as Error).message);
    }
  }, []);

  const refreshAccount = useCallback(() => attempt(async () => setAccount(await request('/api/auth-status'))), [attempt]);
  const refreshEvidence = useCallback(() => attempt(async () => setEvidence(await request('/api/evidence'))), [attempt]);

  useEffect(() => {
    const es = new EventSource('/events');
    es.onopen = () => {
      setConnected(true);
      void refreshAccount();
      void attempt(async () => {
        const data = await request<{ tests: CatalogTest[]; canPause: boolean; canUpload: boolean }>('/api/catalog');
        setCatalog(data.tests);
        setCanPause(data.canPause);
        setCanUpload(data.canUpload);
      });
    };
    es.onerror = () => setConnected(false);
    es.onmessage = (msg) => {
      const ev = JSON.parse(msg.data) as UiEvent;
      dispatch(ev);
      if (ev.type.startsWith('auth-')) void refreshAccount();
      if (ev.type === 'auth-end' && !ev.ok) setError(ev.error ?? 'Sign-in failed.');
    };
    return () => es.close();
  }, [attempt, refreshAccount]);

  // New files appear when tests pass. Keyed on the count so that replaying a
  // long run asks once, not once per test.
  const passed = run.tests.filter((t) => t.status === 'passed').length;
  useEffect(() => {
    const timer = setTimeout(refreshEvidence, 300);
    return () => clearTimeout(timer);
  }, [passed, run.status, refreshEvidence]);

  const post = (url: string, body: object = {}) => attempt(() => request(url, body));
  return {
    run,
    connected,
    account,
    catalog,
    canPause,
    canUpload,
    evidence,
    error,
    start: (opts: StartOptions) => post('/api/start', opts),
    upload: (cell: { method: string; project: string; id: string }) =>
      post('/api/upload', { methods: [cell.method], projects: [cell.project], ids: [cell.id] }),
    stop: () => post('/api/stop'),
    setPaused: (paused: boolean) => post(paused ? '/api/pause' : '/api/resume'),
    signIn: (email?: string) => post('/api/auth-setup', email ? { email } : {}),
    sendCode: async (code: string) => {
      await post('/api/auth-code', { code });
      await refreshAccount();
    },
    cancelSignIn: () => post('/api/auth-cancel'),
  };
}
