import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';

const digest = (s: string) => createHash('sha256').update(s).digest();

/** HTTP Basic login. Any user name is accepted; only the password counts. */
export function requirePassword(password: string): RequestHandler {
  const expected = digest(password);
  return (req, res, next) => {
    const [scheme, encoded] = (req.get('authorization') ?? '').split(' ');
    const decoded = scheme?.toLowerCase() === 'basic' ? Buffer.from(encoded ?? '', 'base64').toString() : '';
    const given = decoded.slice(decoded.indexOf(':') + 1);
    if (decoded && timingSafeEqual(digest(given), expected)) return next();
    res.set('WWW-Authenticate', 'Basic realm="KWH Payments", charset="UTF-8"').status(401).send('Login required');
  };
}

/** Stops another website open in the same browser from starting or stopping runs. */
export const sameOriginOnly: RequestHandler = (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  const site = req.get('sec-fetch-site');
  const origin = req.get('origin');
  let ok = true;
  if (site) ok = site === 'same-origin' || site === 'none';
  else if (origin) ok = URL.canParse(origin) && new URL(origin).host === req.get('host');
  if (ok) return next();
  res.status(403).json({ error: 'Cross-site request refused' });
};

export function isLoopback(host: string): boolean {
  return host === 'localhost' || host === '::1' || host.startsWith('127.');
}
