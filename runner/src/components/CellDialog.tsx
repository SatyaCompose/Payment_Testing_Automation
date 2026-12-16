import { useEffect, useRef } from 'react';
import { duration, methodLabel, projectLabel } from '../labels';
import type { Evidence, TestRecord, Upload } from '../types';
import { CELL, type Cell, type CellState } from './Board';

interface Props {
  cell: Cell;
  titles: string[];
  state: CellState;
  records: TestRecord[];
  evidence?: Evidence;
  canRun: boolean;
  upload?: Upload;
  /** Missing when uploading is not set up. */
  onUpload?: () => void;
  onRun: () => void;
  onClose: () => void;
}

export function CellDialog({ cell, titles, state, records, evidence, canRun, upload, onUpload, onRun, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      aria-labelledby="cell-title"
      className="m-auto max-h-[92dvh] w-[min(960px,calc(100vw-1.5rem))] overflow-y-auto p-0 text-ink backdrop:bg-ink/60"
    >
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 bg-cream px-5 py-4">
        <div>
          <h2 id="cell-title" className="font-display text-xl font-extrabold">
            {cell.id} {methodLabel(cell.method)}, {projectLabel(cell.project)}
          </h2>
          {titles.map((t) => (
            <p key={t} className="text-sm text-muted">
              {t.replace(`${cell.id} `, '')}
            </p>
          ))}
        </div>
        <button className="btn-line px-3 py-1.5" onClick={() => ref.current?.close()}>
          Close
        </button>
      </div>

      <div className="space-y-6 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-semibold">{CELL[state].label}</p>
          <div className="flex flex-wrap gap-2">
            {evidence && onUpload && (
              <button className="btn-line" disabled={upload?.state === 'sending'} onClick={onUpload}>
                {upload?.state === 'sending' ? 'Uploading…' : upload?.state === 'done' ? 'Uploaded ✓' : 'Add to Drive and Doc'}
              </button>
            )}
            <button className="btn-dark" disabled={!canRun} onClick={onRun}>
              Run only this test
            </button>
          </div>
        </div>

        {upload?.state === 'failed' && (
          <p role="alert" className="border-l-4 border-brand bg-brand-soft p-3 text-sm">
            Not uploaded: {upload.error}
          </p>
        )}

        {records.map((r) => (
          <div key={r.id} className="space-y-3">
            {r.durationMs !== undefined && (
              <p className="text-sm text-muted">
                {records.length > 1 && `${r.title}: ${r.status}. `}
                Took {duration(r.durationMs)}.
              </p>
            )}
            {r.error && (
              <pre
                className={`max-h-72 overflow-auto whitespace-pre-wrap break-words border-l-4 p-3 text-xs ${
                  r.status === 'skipped' ? 'border-ink/30 bg-paper' : 'border-brand bg-brand-soft'
                }`}
              >
                {r.error}
              </pre>
            )}
            {r.failureShot && (
              <figure>
                <figcaption className="mb-2 text-sm font-semibold">Screen when it failed</figcaption>
                <img
                  src={`/failures/${r.failureShot.split('/').map(encodeURIComponent).join('/')}?v=${r.startedAt}`}
                  alt="Page at the moment of failure"
                  className="max-w-full border border-line"
                />
              </figure>
            )}
          </div>
        ))}

        {evidence && (
          <div className="space-y-3">
            <p className="text-sm font-semibold">Last passed {new Date(evidence.takenAt).toLocaleString('en-AU')}</p>
            <div className="grid items-start gap-4 md:grid-cols-2">
              {evidence.video && <video src={evidence.video} controls preload="metadata" className="max-h-[70vh] w-full bg-ink" />}
              {evidence.screenshots.map((src) => (
                <a key={src} href={src} target="_blank" rel="noreferrer" title="Open full size">
                  <img src={src} alt="Order confirmation" className="max-h-[70vh] w-full border border-line object-cover object-top" />
                </a>
              ))}
            </div>
          </div>
        )}
        {!evidence && records.length === 0 && (
          <p className="text-sm text-muted">There is no screenshot or recording of this test on the test machine.</p>
        )}
      </div>
    </dialog>
  );
}
