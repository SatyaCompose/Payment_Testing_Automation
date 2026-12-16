import { useMemo, useState } from 'react';
import { AuthPanel } from './components/AuthPanel';
import { Board, type Cell, type CellState } from './components/Board';
import { CellDialog } from './components/CellDialog';
import { Header } from './components/Header';
import { RunLog } from './components/RunLog';
import { RunPanel, type Options } from './components/RunPanel';
import { useTestStream } from './hooks/useTestStream';
import { cellKey, isFailed } from './labels';
import type { TestRecord } from './types';

export default function App() {
  const s = useTestStream();
  const [methods, setMethods] = useState(['credit-card', 'paypal', 'afterpay']);
  const [ids, setIds] = useState<string[]>([]);
  const [options, setOptions] = useState<Options>({
    projects: ['chromium-desktop', 'android-chrome'],
    recordVideo: true,
    workers: 3,
    slowMoMs: 0,
    gpayManual: false,
    skipDone: false,
    upload: false,
  });
  const [open, setOpen] = useState<Cell | null>(null);

  const running = s.run.status === 'running';
  const catalog = s.catalog ?? [];
  const chosen = catalog.filter((t) => methods.includes(t.method) && ids.includes(t.id));
  const scope = s.run.scope;
  const total = scope
    ? catalog.filter((t) => scope.methods.includes(t.method) && scope.ids.includes(t.id)).length * scope.projects.length
    : 0;
  const evidence = useMemo(() => new Map(s.evidence.map((e) => [cellKey(e.method, e.id, e.project), e])), [s.evidence]);
  const records = useMemo(() => {
    const map = new Map<string, TestRecord[]>();
    for (const t of s.run.tests) {
      const key = cellKey(t.method, t.testId, t.project);
      map.set(key, [...(map.get(key) ?? []), t]);
    }
    return map;
  }, [s.run.tests]);

  const stateOf = (key: string): CellState => {
    const tests = records.get(key);
    if (tests) {
      if (tests.some((t) => t.status === 'running')) return 'running';
      if (tests.some(isFailed)) return 'failed';
      return tests.some((t) => t.status === 'passed') ? 'passed' : 'skipped';
    }
    const [method, id, project] = key.split('|');
    if (running && scope?.methods.includes(method) && scope.ids.includes(id) && scope.projects.includes(project)) return 'queued';
    return evidence.has(key) ? 'earlier' : 'empty';
  };

  let blocked: string | undefined;
  if (s.account?.running) blocked = 'Finish signing in first.';
  else if (s.account && !s.account.signedIn) blocked = 'Sign in to the store account first.';
  else if (s.account?.expired && chosen.some((t) => t.title.includes('Logged-in')))
    blocked = 'The sign-in has expired. Sign in again, or untick the logged-in tests.';
  const openKey = open && cellKey(open.method, open.id, open.project);

  return (
    <>
      <Header run={s.run} total={total} connected={s.connected} account={s.account?.email} />
      {s.error && (
        <p role="alert" className="bg-brand-soft px-4 py-3 text-center text-sm font-semibold text-[#a3231a]">
          {s.error}
        </p>
      )}
      <main className="mx-auto grid max-w-[1500px] gap-8 px-4 py-6 pb-32 sm:px-8 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-10 lg:py-8">
        <aside className="space-y-6 self-start bg-cream p-5">
          <AuthPanel account={s.account} disabled={running} onSignIn={s.signIn} onCode={s.sendCode} onCancel={s.cancelSignIn} />
          <hr className="border-ink/15" />
          <RunPanel
            options={options}
            onChange={setOptions}
            count={chosen.length * options.projects.length}
            usesGooglePay={chosen.some((t) => /google pay/i.test(t.title))}
            running={running}
            paused={s.run.paused}
            canPause={s.canPause}
            canUpload={s.canUpload}
            blocked={blocked}
            onStart={() => s.start({ ...options, methods, ids })}
            onStop={s.stop}
            onPause={s.setPaused}
          />
        </aside>
        <div className="min-w-0 space-y-12">
          {s.catalog ? (
            <Board
              catalog={catalog}
              projects={options.projects}
              methods={methods}
              ids={ids}
              locked={running}
              stateOf={stateOf}
              onMethods={setMethods}
              onIds={setIds}
              onOpen={setOpen}
            />
          ) : (
            <p className="text-muted">Reading the list of tests…</p>
          )}
          <RunLog run={s.run} onOpen={(t) => setOpen({ method: t.method, id: t.testId, project: t.project })} />
        </div>
      </main>
      {open && openKey && (
        <CellDialog
          key={openKey}
          cell={open}
          titles={catalog.filter((t) => t.method === open.method && t.id === open.id).map((t) => t.title)}
          state={stateOf(openKey)}
          records={records.get(openKey) ?? []}
          evidence={evidence.get(openKey)}
          canRun={!running && !s.account?.running && !!s.account?.signedIn}
          upload={s.run.uploads[openKey]}
          onUpload={s.canUpload ? () => s.upload(open) : undefined}
          onRun={() => {
            void s.start({ ...options, methods: [open.method], ids: [open.id], projects: [open.project] });
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
