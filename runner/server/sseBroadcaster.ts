import type express from 'express';

const MAX_LOGS = 500;

/**
 * Multi-client Server-Sent-Events broadcaster. It keeps the current run's
 * events and replays them to each new connection, so a page refresh, a
 * dropped connection or a second viewer sees the whole run.
 */
export class SseBroadcaster {
  private readonly clients = new Set<express.Response>();
  private history: { type?: string }[] = [];

  register(req: express.Request, res: express.Response): void {
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    for (const ev of [{ type: 'hello' }, ...this.history]) res.write(frame(ev));
    this.clients.add(res);
    const keepAlive = setInterval(() => res.write(': ping\n\n'), 20_000);
    req.on('close', () => {
      clearInterval(keepAlive);
      this.clients.delete(res);
    });
  }

  broadcast(payload: unknown): void {
    this.remember(payload as { type?: string });
    for (const res of this.clients) {
      try {
        res.write(frame(payload));
      } catch {
        // one dead browser tab must not affect the others
      }
    }
  }

  private remember(ev: { type?: string }): void {
    if (ev.type?.startsWith('auth-')) return; // served by /api/auth-status
    if (ev.type === 'run-start') this.history = [];
    this.history.push(ev);
    if (ev.type === 'log' && this.history.filter((e) => e.type === 'log').length > MAX_LOGS) {
      this.history.splice(this.history.findIndex((e) => e.type === 'log'), 1);
    }
  }
}

function frame(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}
