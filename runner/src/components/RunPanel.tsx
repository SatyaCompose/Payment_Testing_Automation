import { useState } from 'react';
import { PROJECTS } from '../labels';
import type { StartOptions } from '../types';

export type Options = Omit<StartOptions, 'ids' | 'methods'>;

interface Props {
  options: Options;
  onChange: (next: Options) => void;
  /** Tests in the current selection. */
  count: number;
  usesGooglePay: boolean;
  running: boolean;
  paused: boolean;
  canPause: boolean;
  canUpload: boolean;
  blocked?: string;
  onStart: () => void;
  onStop: () => void;
  onPause: (paused: boolean) => void;
}

export function RunPanel(p: Props) {
  const { options: o } = p;
  const [confirming, setConfirming] = useState(false);
  const set = (patch: Partial<Options>) => p.onChange({ ...o, ...patch });
  const toggle = (project: string) =>
    set({ projects: PROJECTS.map((x) => x.value).filter((v) => (v === project) !== o.projects.includes(v)) });
  const check = (key: 'recordVideo' | 'upload' | 'skipDone' | 'gpayManual', label: string) => (
    <label className="flex cursor-pointer items-start gap-2.5">
      <input type="checkbox" className="mt-0.5" checked={o[key]} onChange={(e) => set({ [key]: e.target.checked })} />
      <span>{label}</span>
    </label>
  );

  return (
    <div className="space-y-5 text-sm">
      <fieldset disabled={p.running} className="space-y-5 disabled:opacity-50">
        <div>
          <h2 className="mb-2 font-display text-lg font-extrabold">Devices</h2>
          <div className="grid grid-cols-2 gap-2">
            {PROJECTS.map((x) => {
              const on = o.projects.includes(x.value);
              return (
                <button
                  key={x.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(x.value)}
                  className={`rounded border-2 px-2 py-2.5 font-semibold ${
                    on ? 'border-ink bg-ink text-white' : 'border-ink/25 bg-white/60 hover:border-ink'
                  }`}
                >
                  {x.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="space-y-2.5">
          <h2 className="font-display text-lg font-extrabold">Options</h2>
          {check('recordVideo', 'Record a video of each test')}
          {p.canUpload && check('upload', 'Add each pass to Google Drive and the Doc')}
          {check('skipDone', 'Skip tests that already have a screenshot')}
          {p.usesGooglePay && check('gpayManual', 'Someone is at the test machine to click Pay in Google Pay')}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="space-y-1.5 font-semibold">
              At the same time
              <select
                className="field font-normal"
                value={o.gpayManual ? 1 : o.workers}
                disabled={o.gpayManual}
                onChange={(e) => set({ workers: Number(e.target.value) })}
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? '1 test' : `${n} tests`}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5 font-semibold">
              Speed
              <select className="field font-normal" value={o.slowMoMs} onChange={(e) => set({ slowMoMs: Number(e.target.value) })}>
                <option value={0}>Normal</option>
                <option value={250}>Slow</option>
                <option value={600}>Very slow</option>
              </select>
            </label>
          </div>
          {o.workers > 1 && !o.gpayManual && (
            <p className="text-muted">Logged-in tests share one cart, so they always run one by one, last.</p>
          )}
        </div>
      </fieldset>

      {/* Stays in reach at the bottom of a phone screen. */}
      <div className="fixed inset-x-0 bottom-0 z-20 space-y-2 border-t border-line bg-cream p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:static lg:border-0 lg:p-0">
        {p.running && confirming && (
          <div className="flex gap-2">
            <button
              className="btn-red flex-1 py-3.5"
              onClick={() => {
                setConfirming(false);
                p.onStop();
              }}
            >
              Yes, stop the run
            </button>
            <button className="btn-line" onClick={() => setConfirming(false)}>
              Keep going
            </button>
          </div>
        )}
        {p.running && !confirming && (
          <div className="flex gap-2">
            <button className="btn-red flex-1 py-3.5" onClick={() => setConfirming(true)}>
              Stop
            </button>
            {p.canPause && (
              <button className="btn-line" onClick={() => p.onPause(!p.paused)}>
                {p.paused ? 'Resume' : 'Pause'}
              </button>
            )}
          </div>
        )}
        {!p.running && (
          <>
            <button className="btn-dark w-full py-3.5 text-base" disabled={!p.count || !!p.blocked} onClick={p.onStart}>
              {p.count ? `Run ${p.count} ${p.count === 1 ? 'test' : 'tests'}` : 'Choose tests to run'}
            </button>
            {p.blocked && <p className="font-semibold text-brand">{p.blocked}</p>}
            {!p.blocked && p.usesGooglePay && !o.gpayManual && (
              <p className="text-muted">Google Pay tests will be skipped unless someone can click Pay.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
