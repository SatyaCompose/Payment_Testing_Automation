import { useEffect, useRef } from 'react';
import { cellKey, duration, isFailed, methodLabel, projectLabel } from '../labels';
import type { Run, TestRecord } from '../types';

const STATUS: Record<TestRecord['status'], { label: string; order: number; cls: string }> = {
  running: { label: 'Running', order: 0, cls: '' },
  failed: { label: 'Failed', order: 1, cls: 'text-brand' },
  timedOut: { label: 'Timed out', order: 1, cls: 'text-brand' },
  interrupted: { label: 'Stopped', order: 1, cls: 'text-brand' },
  skipped: { label: 'Skipped', order: 2, cls: 'text-muted' },
  passed: { label: 'Passed', order: 3, cls: 'text-sage' },
};

const UPLOAD = { sending: 'Uploading…', done: 'Uploaded', failed: 'Not uploaded' };

export function RunLog({ run, onOpen }: { run: Run; onOpen: (t: TestRecord) => void }) {
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [run.logs.length]);
  if (run.status === 'idle') return null;
  const { uploads } = run;

  const tests = [...run.tests].sort((a, b) => STATUS[a.status].order - STATUS[b.status].order || b.startedAt - a.startedAt);
  const nothingRan = run.status === 'completed' && tests.length === 0;
  return (
    <section className="space-y-4">
      <h2 className="font-display text-2xl font-extrabold tracking-tight">{run.status === 'running' ? 'This run' : 'Last run'}</h2>
      {nothingRan && (
        <p className="border-l-4 border-brand bg-brand-soft p-3 text-sm">No test ran. The technical log below shows why.</p>
      )}
      {run.status === 'running' && tests.length === 0 && <p className="text-sm text-muted">Opening the browsers…</p>}
      {tests.length > 0 && (
        <ul className="max-h-[28rem] divide-y divide-line overflow-y-auto border-y border-line">
          {tests.map((t) => (
            <li key={t.id}>
              <button className="flex w-full items-baseline gap-4 py-2.5 text-left text-sm hover:bg-paper" onClick={() => onOpen(t)}>
                <span className={`w-20 shrink-0 font-bold ${STATUS[t.status].cls}`}>{STATUS[t.status].label}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">
                    {t.testId} {methodLabel(t.method)}, {projectLabel(t.project)}
                  </span>
                  {t.error && (
                    <span className={`block text-muted ${isFailed(t) ? 'line-clamp-2' : 'truncate'}`}>{t.error.split('\n')[0]}</span>
                  )}
                </span>
                {uploads[cellKey(t.method, t.testId, t.project)] && (
                  <span className="text-muted">{UPLOAD[uploads[cellKey(t.method, t.testId, t.project)].state]}</span>
                )}
                {t.durationMs !== undefined && <span className="tabular-nums text-muted">{duration(t.durationMs)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <details open={nothingRan || undefined}>
        <summary className="cursor-pointer text-sm font-semibold">Technical log</summary>
        <div ref={logRef} tabIndex={0} className="mt-2 max-h-72 overflow-auto bg-paper p-3 font-mono text-xs leading-relaxed">
          {run.logs.map((l, i) => (
            <div
              key={i}
              className={`whitespace-pre-wrap break-words ${l.level === 'error' ? 'text-brand' : l.level === 'warn' ? 'text-berry' : ''}`}
            >
              {new Date(l.ts).toLocaleTimeString('en-AU')} {l.msg}
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
