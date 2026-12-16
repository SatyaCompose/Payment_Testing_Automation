import fs from 'node:fs';
import path from 'node:path';
import { cellKey, methodLabel, projectLabel } from '../src/labels';
import { listEvidence } from './catalog';

export interface UploadTarget {
  method: string;
  id: string;
  project: string;
}

export interface UploadEvent {
  type: 'upload';
  key: string;
  state: 'sending' | 'done' | 'failed';
  error?: string;
  timestamp: number;
}

const TYPES: Record<string, string> = { '.png': 'image/png', '.webm': 'video/webm' };
/** Apps Script refuses requests over 50 MB, and base64 adds a third. */
const MAX_FILES_BYTES = 36 * 1024 * 1024;

/** Sends a test's evidence to the Apps Script in runner/google/, one test at a time. */
export class Uploader {
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly screenshots: string,
    private readonly url: string,
    private readonly secret: string,
    private readonly emit: (ev: UploadEvent) => void,
  ) {}

  get enabled(): boolean {
    return !!this.url && !!this.secret;
  }

  /** `since` leaves out files from before that time, so a run never sends old evidence. */
  add(target: UploadTarget, since = 0): Promise<void> {
    const report = (state: UploadEvent['state'], error?: string) =>
      this.emit({ type: 'upload', key: cellKey(target.method, target.id, target.project), state, error, timestamp: Date.now() });
    report('sending');
    this.queue = this.queue.then(async () => {
      try {
        await this.send(target, since);
        report('done');
      } catch (err) {
        report('failed', err instanceof Error ? err.message : String(err));
      }
    });
    return this.queue;
  }

  private async send(target: UploadTarget, since: number): Promise<void> {
    const found = listEvidence(this.screenshots).find(
      (e) => e.method === target.method && e.id === target.id && e.project === target.project,
    );
    const file = (href?: string) => {
      if (!href) return undefined;
      const parts = new URL(href, 'http://x').pathname.split('/').slice(2).map(decodeURIComponent);
      const full = path.join(this.screenshots, ...parts);
      return fs.statSync(full).mtimeMs >= since ? full : undefined;
    };
    const shot = file(found?.screenshots.find((s) => s.includes('order-confirmation')) ?? found?.screenshots[0]);
    if (!shot) throw new Error('There is no new screenshot to upload.');
    const video = file(found?.video);
    const bytes = [shot, video].reduce((sum, f) => sum + (f ? fs.statSync(f).size : 0), 0);
    if (bytes > MAX_FILES_BYTES) throw new Error('The files are too large to upload (over 36 MB).');

    const name = `${target.id} ${methodLabel(target.method)}, ${projectLabel(target.project)}`;
    const pack = (f: string) => ({
      name: `${new Date(fs.statSync(f).mtimeMs).toISOString().slice(0, 10)} ${name}${path.extname(f)}`,
      type: TYPES[path.extname(f)],
      data: fs.readFileSync(f).toString('base64'),
    });
    const res = await fetch(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: this.secret, name, screenshot: pack(shot), video: video && pack(video) }),
      signal: AbortSignal.timeout(300_000),
    });
    // Google answers with a web page, not JSON, when the script is not deployed for anyone to reach.
    const answer = await res.json().catch(() => ({ error: `Google answered ${res.status}. Check UPLOAD_URL and who may access the script.` }));
    if (!answer.ok) throw new Error(answer.error ?? 'The upload failed.');
  }
}
