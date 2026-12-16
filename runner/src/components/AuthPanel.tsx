import { useState, type FormEvent } from 'react';
import type { Account } from '../types';

interface Props {
  account: Account | null;
  disabled: boolean;
  onSignIn: (email?: string) => void;
  onCode: (code: string) => void;
  onCancel: () => void;
}

export function AuthPanel({ account, disabled, onSignIn, onCode, onCancel }: Props) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  if (!account) return <p className="text-sm text-muted">Checking the store account…</p>;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (account.awaitingCode) {
      onCode(code);
      setCode('');
    } else {
      onSignIn(email.trim());
      setOpen(false);
    }
  };

  if (account.running) {
    return (
      <form onSubmit={submit} className="space-y-3">
        <h2 className="font-display text-lg font-extrabold">Signing in</h2>
        {account.awaitingCode ? (
          <label className="block space-y-1.5 text-sm font-semibold">
            Code from the email
            <input
              className="field text-lg tracking-[0.3em]"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="one-time-code"
              inputMode="numeric"
              autoFocus
              required
            />
          </label>
        ) : (
          <p className="break-words text-sm text-muted" role="status">
            {account.progress[account.progress.length - 1] ?? 'Opening the sign-in window on the test machine…'}
          </p>
        )}
        <div className="flex gap-2">
          {account.awaitingCode && <button className="btn-dark flex-1">Sign in</button>}
          <button type="button" className="btn-line" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-extrabold">Store account</h2>
          <p className="truncate text-sm">{account.signedIn ? (account.email ?? 'Signed in') : 'Not signed in'}</p>
        </div>
        {account.signedIn && (
          <button className="link shrink-0 pt-1 text-sm disabled:opacity-40" onClick={() => {
              setEmail(account.email ?? '');
              setOpen(!open);
            }} disabled={disabled}>
            {open ? 'Cancel' : account.expired ? 'Sign in again' : 'Change'}
          </button>
        )}
      </div>
      {account.expired && (
        <p className="border-l-4 border-brand bg-white px-3 py-2 text-sm">
          This sign-in has expired; the store ends it after a day. Sign in again before running logged-in tests.
        </p>
      )}
      {account.isGuestAccount && (
        <p className="border-l-4 border-brand bg-white px-3 py-2 text-sm">
          This is the address the guest tests use. Sign in with a different account before running logged-in tests.
        </p>
      )}
      {(open || !account.signedIn) && (
        <form onSubmit={submit} className="space-y-3">
          <label className="block space-y-1.5 text-sm font-semibold">
            Email address
            <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </label>
          <button className="btn-dark w-full" disabled={disabled}>
            Email me a code
          </button>
          <p className="text-sm text-muted">
            For Google Pay,{' '}
            <button type="button" className="link text-ink" onClick={() => onSignIn()} disabled={disabled}>
              sign in with Google
            </button>{' '}
            at the test machine instead.
          </p>
        </form>
      )}
    </div>
  );
}
