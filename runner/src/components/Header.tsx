import { useEffect, useState } from 'react';
import { duration, isFailed } from '../labels';
import type { Run } from '../types';

const STATUS = { idle: 'Ready to run', running: 'Running', stopped: 'Stopped', completed: 'Finished' };

export function Header({ run, total, connected, account }: { run: Run; total: number; connected: boolean; account?: string }) {
  const running = run.status === 'running';
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  const count = (f: (t: Run['tests'][number]) => boolean) => run.tests.filter(f).length;
  const done = count((t) => t.status !== 'running');
  const failed = count(isFailed);
  const skipped = count((t) => t.status === 'skipped');
  const strip = [
    { label: run.paused ? 'Paused' : STATUS[run.status], value: total ? `${done} of ${total}` : '' },
    { label: 'Passed', value: count((t) => t.status === 'passed') },
    { label: skipped ? `Failed (${skipped} skipped)` : 'Failed', value: failed, alert: failed > 0 },
    { label: 'Time', value: run.startedAt ? duration((run.endedAt ?? Math.max(now, run.startedAt)) - run.startedAt) : '0:00' },
  ];

  return (
    <header>
      <div className="bg-ink text-sm text-white">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-2.5 sm:px-8">
          <span className="font-semibold">Staging</span>
          <span className="truncate" role="status">
            {connected ? (account ?? 'Not signed in') : 'Connection lost. Reconnecting…'}
          </span>
        </div>
      </div>
      <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-5 sm:px-8">
        <img src="/kwh-logo.webp" alt="Kitchen Warehouse" width={252} height={53} className="h-9 w-auto sm:h-11" />
        <h1 className="font-display text-xl font-extrabold tracking-tight sm:border-l sm:border-line sm:pl-6 sm:text-2xl">
          Payments testing
        </h1>
      </div>
      <div className="bg-sage text-white">
        <dl className="mx-auto grid max-w-[1500px] grid-cols-2 sm:grid-cols-4 sm:px-4">
          {strip.map((s) => (
            <div
              key={s.label}
              className={`flex min-h-[52px] items-center justify-between gap-3 border-white/30 px-4 py-3 even:border-l sm:border-l sm:first:border-l-0 ${
                s.alert ? 'bg-brand' : ''
              }`}
            >
              <dt className="text-sm font-semibold">{s.label}</dt>
              <dd className="whitespace-nowrap font-display text-xl font-extrabold tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
        {running && total > 0 && (
          <div className="h-1 bg-black/20">
            <div className="h-full bg-white transition-[width] duration-700" style={{ width: `${(done / total) * 100}%` }} />
          </div>
        )}
      </div>
    </header>
  );
}
