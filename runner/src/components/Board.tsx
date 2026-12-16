import { Fragment, useEffect, useRef } from 'react';
import { cellKey, METHODS, methodLabel, projectLabel, PROJECTS, rowLabel, SECTIONS } from '../labels';
import type { CatalogTest } from '../types';

export type CellState = 'running' | 'queued' | 'failed' | 'passed' | 'skipped' | 'earlier' | 'empty';

export const CELL: Record<CellState, { label: string; icon: string; cls: string }> = {
  passed: { label: 'Passed', icon: '✓', cls: 'bg-sage text-white' },
  failed: { label: 'Failed', icon: '✕', cls: 'bg-brand text-white' },
  running: { label: 'Running', icon: '●', cls: 'bg-ink text-white [&>span]:animate-pulse' },
  queued: { label: 'Waiting', icon: '', cls: 'border-2 border-dashed border-ink/50 bg-white' },
  skipped: { label: 'Skipped', icon: '–', cls: 'hatched border border-line' },
  earlier: { label: 'Passed in an earlier run', icon: '✓', cls: 'bg-sage-soft text-sage' },
  empty: { label: 'No result yet', icon: '', cls: 'border border-line bg-white' },
};

export interface Cell {
  method: string;
  id: string;
  project: string;
}

interface Props {
  catalog: CatalogTest[];
  projects: string[];
  methods: string[];
  ids: string[];
  locked: boolean;
  stateOf: (key: string) => CellState;
  onMethods: (next: string[]) => void;
  onIds: (next: string[]) => void;
  onOpen: (cell: Cell) => void;
}

interface CheckProps {
  on: boolean;
  some?: boolean;
  label: string;
  disabled: boolean;
  onToggle: () => void;
}

/** Checkbox that can also show "some of them". */
function Check({ on, some, label, disabled, onToggle }: CheckProps) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !on && !!some;
  }, [on, some]);
  return <input ref={ref} type="checkbox" aria-label={label} checked={on} disabled={disabled} onChange={onToggle} />;
}

export function Board({ catalog, projects, methods, ids, locked, stateOf, onMethods, onIds, onOpen }: Props) {
  const allIds = [...new Set(catalog.map((t) => t.id))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const sections = [...new Set(allIds.map((id) => id.split('.')[0]))];
  const titles = new Map(catalog.map((t) => [`${t.method}|${t.id}`, t.title]));
  const columns = PROJECTS.filter((p) => projects.includes(p.value));
  const toggleIds = (group: string[]) =>
    onIds(group.every((id) => ids.includes(id)) ? ids.filter((id) => !group.includes(id)) : [...new Set([...ids, ...group])]);
  const toggleMethod = (method: string) =>
    onMethods(METHODS.map((m) => m.value).filter((v) => (v === method) !== methods.includes(v)));
  const gap = (i: number) => (i === 0 ? 'border-l-8 border-white' : '');

  return (
    <section aria-labelledby="board-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id="board-title" className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          {locked ? 'Progress' : 'Choose what to run'}
        </h2>
        <div className="flex gap-4 text-sm">
          <button className="link disabled:opacity-40" disabled={locked} onClick={() => onIds(allIds.filter((id) => parseInt(id, 10) <= 5))}>
            Sections 1 to 5
          </button>
          <button className="link disabled:opacity-40" disabled={locked} onClick={() => onIds(allIds)}>
            All
          </button>
          <button className="link disabled:opacity-40" disabled={locked || !ids.length} onClick={() => onIds([])}>
            Clear
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <td className="sticky left-0 z-10 min-w-[9.5rem] bg-white" />
              {METHODS.map((m) => (
                <th key={m.value} colSpan={columns.length || 1} scope="colgroup" className="border-l-8 border-white p-0">
                  <label
                    className={`flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap px-2 py-2.5 ${
                      methods.includes(m.value) ? 'bg-cream' : 'bg-paper text-muted'
                    }`}
                  >
                    <Check on={methods.includes(m.value)} label={m.label} disabled={locked} onToggle={() => toggleMethod(m.value)} />
                    {m.label}
                  </label>
                </th>
              ))}
            </tr>
            <tr className="text-xs text-muted">
              <td className="sticky left-0 z-10 bg-white" />
              {METHODS.map((m) =>
                columns.map((p, i) => (
                  <th key={m.value + p.value} scope="col" className={`pb-1 pt-2 font-medium ${gap(i)}`}>
                    <abbr title={p.label} className="no-underline">
                      {p.short}
                    </abbr>
                  </th>
                )),
              )}
            </tr>
          </thead>
          <tbody>
            {sections.map((s) => {
              const group = allIds.filter((id) => id.startsWith(`${s}.`));
              return (
                <Fragment key={s}>
                  <tr>
                    <th
                      scope="rowgroup"
                      colSpan={1 + METHODS.length * Math.max(1, columns.length)}
                      className="border-t border-line p-0 text-left"
                    >
                      <label className="sticky left-0 inline-flex cursor-pointer items-center gap-2.5 pb-1 pt-3 font-display text-base font-bold">
                        <Check
                          on={group.every((id) => ids.includes(id))}
                          some={group.some((id) => ids.includes(id))}
                          label={`Section ${s}: ${SECTIONS[s] ?? ''}`}
                          disabled={locked}
                          onToggle={() => toggleIds(group)}
                        />
                        {s}. {SECTIONS[s] ?? 'Other'}
                      </label>
                    </th>
                  </tr>
                  {group.map((id) => (
                    <tr key={id} className="group">
                      <th scope="row" className="sticky left-0 z-10 bg-white p-0 text-left font-normal">
                        <label className="flex cursor-pointer items-center gap-2.5 py-1 pl-6 pr-2">
                          <Check
                            on={ids.includes(id)}
                            label={`${id} ${rowLabel(id, catalog)}`}
                            disabled={locked}
                            onToggle={() => toggleIds([id])}
                          />
                          <span className="font-semibold tabular-nums">{id}</span>
                          <span className="text-muted group-hover:text-ink">{rowLabel(id, catalog)}</span>
                        </label>
                      </th>
                      {METHODS.map((m) =>
                        columns.map((p, i) => {
                          const title = titles.get(`${m.value}|${id}`);
                          const state = CELL[stateOf(cellKey(m.value, id, p.value))];
                          const picked = !locked && methods.includes(m.value) && ids.includes(id);
                          return (
                            <td key={m.value + p.value} className={`p-[3px] ${gap(i)}`}>
                              {title && (
                                <button
                                  onClick={() => onOpen({ method: m.value, id, project: p.value })}
                                  title={`${title}, ${p.label}: ${state.label}`}
                                  aria-label={`${id} ${methodLabel(m.value)}, ${projectLabel(p.value)}: ${state.label}`}
                                  className={`flex h-8 w-full min-w-9 items-center justify-center rounded-sm text-sm font-bold hover:brightness-95 ${
                                    state.cls
                                  } ${picked ? 'ring-2 ring-ink' : ''}`}
                                >
                                  <span aria-hidden>{state.icon}</span>
                                </button>
                              )}
                            </td>
                          );
                        }),
                      )}
                    </tr>
                  ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
        {Object.values(CELL).map((c) => (
          <li key={c.label} className="flex items-center gap-2">
            <span aria-hidden className={`flex h-5 w-6 items-center justify-center rounded-sm text-xs font-bold ${c.cls}`}>
              {c.icon}
            </span>
            {c.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
