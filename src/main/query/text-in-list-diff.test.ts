// An In list (or an Or of equalities) of texts that share a long beginning (« FAC-2025-000123 »), on a table big enough for the probe (short look: more than PROBE.rows rows): the wide look of
// the text pre-filter (compile.ts textPrefilter, `wide`). Random lists, as typed, in the other case, with a trailing space, with an ignored character inside, absent, through a LOCAL table and a
// table LINKED from another file, with a sort, TOP, other criteria, Not In, a datasheet filter: the rows in the same order and the same total as the plain form (TEXT_PREFIX.max 0, no probe).
// Long run: BASECRAFT_TEXT_PREFIX_DIFF_LONG=1 npx vitest run src/main/query/text-in-list-diff.test.ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBaseFile, openBaseFile } from '../db/file-format';
import type { RiskProbe } from '../db/location-risk';
import { addLinks } from '../links/store';
import { createTable } from '../db/schema';
import { Session } from '../session';
import { f, t } from '../../shared/test-fixtures';
import type { SortOrderId } from '../../shared/sort-orders';
import { PROBE, TEXT_PREFIX } from './compile';

const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:\\Users\\x', windowsDriveType: () => 3 };
const N = 70000; // the short look of « FAC » reads them all: more than PROBE.rows (5000) and than 40 rows a range of the wide look (compile.ts WIDE_TABLE)
const ORDERS: SortOrderId[] = ['general', 'turkish'];
const long = process.env.BASECRAFT_TEXT_PREFIX_DIFF_LONG === '1';

function rng(seed: number) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  return { r, int: (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1)), pick: <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]! };
}
const pad = (n: number, w: number): string => String(n).padStart(w, '0');
/** The stored codes: mostly as typed, some in another case, with trailing spaces, with a character the engine ignores inside (so equal to the plain code), Null. */
function rows(): (string | number | null)[][] {
  const { r, int } = rng(4242);
  return Array.from({ length: N }, (_, i) => {
    const code = `FAC-2025-${pad(i + 1, 6)}`, x = r();
    const w = x < 0.03 ? null : x < 0.08 ? code.toLowerCase() : x < 0.11 ? `${code}${' '.repeat(int(1, 3))}` : x < 0.1103 ? `${code.slice(0, int(10, 14))}\u00ad${code.slice(14)}` : x < 0.1106 ? `${code.slice(0, 11)}\u200b${code.slice(11)}` : code;
    return [int(0, 7), w, int(0, 4)];
  });
}

interface Env { s: Session; dir: string }
const envs = new Map<SortOrderId, Env>();
beforeAll(() => {
  for (const order of ORDERS) {
    const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bcinl-')));
    const data = rows();
    const fill = (file: string, name: string): void => {
      const bd = openBaseFile(file, 'write', '0.0.0').db;
      createTable(bd, t(name, [f('id', 'autoNumber'), f('g', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' }), f('w', 'shortText', { size: 40, indexed: 'yesDuplicates' }), f('s', 'number', { numberSize: 'longInteger' })]));
      const ins = bd.prepare(`INSERT INTO "${name}" ("g", "w", "s") VALUES (?, ?, ?)`);
      bd.exec('BEGIN'); for (const x of data) ins.run(...x); bd.exec('COMMIT');
      bd.close();
    };
    const back = path.join(dir, 'back.basecraft');
    createBaseFile(back, '0.0.0', order); fill(back, 'T');
    const fe = path.join(dir, 'front.basecraft');
    createBaseFile(fe, '0.0.0', order); fill(fe, 'L');
    const front = openBaseFile(fe, 'write', '0.0.0').db;
    addLinks(front, fe, 'basecraft', back, ['T']);
    front.close();
    envs.set(order, { s: Session.open(fe, { appVersion: '0.0.0', region: 'fr-FR', probe, lockDeps: { now: () => 0 }, sessionId: 'a' }), dir });
  }
});
afterAll(() => {
  PROBE.rows = 5000; TEXT_PREFIX.max = 20;
  for (const e of envs.values()) { e.s.close(); fs.rmSync(e.dir, { recursive: true, force: true }); }
});

function generator(seed: number) {
  const { r, int, pick } = rng(seed);
  // a list is clean (the codes as typed or in another case: the pre-filter reads few rows) or dirty (a truncated code, which no row equals but a thousand start with; an ignored character inside, which ends the look there)
  const code = (dirty: boolean): string => {
    const n = pick([int(1, N), int(1, N), int(1, N), int(1, 300), int(N - 50, N + 50)]); // present, absent (past N)
    const c = `FAC-2025-${pad(n, 6)}`;
    return pick([c, c, c, c.toLowerCase(), `${c} `, `${c}x`, `fAc-2025-${pad(n, 6)}`, ...(dirty ? [c.slice(0, int(9, 14)), `${c.slice(0, 12)}­${c.slice(12)}`, `${c.slice(0, 10)}​${c.slice(10)}`] : [])]);
  };
  const list = (n: number): string[] => { const dirty = r() < 0.4; return Array.from({ length: n }, () => `"${code(dirty)}"`); };
  const test = (c: string): string => {
    const n = pick([2, 5, 8, 12, 12, 20, 60]);
    switch (int(0, 5)) {
      case 0: case 1: case 2: return `${c}.w In (${list(n).join(', ')})`;
      case 3: return list(pick([2, 8, 20])).map((x) => `${c}.w = ${x}`).join(' Or ');
      case 4: return `${c}.w Not In (${list(pick([2, 20])).join(', ')})`;
      default: return `(${c}.w In (${list(n).join(', ')}) Or ${c}.g = ${int(0, 7)})`;
    }
  };
  const order = (c: string): string => pick([`${c}.w`, `${c}.w DESC`, `${c}.g, ${c}.id`, `${c}.id DESC`]);
  const shapes: ((c: string) => string)[] = [
    (c) => `SELECT id, g, w FROM ${c} WHERE ${test(c)}`,
    (c) => `SELECT id, g, w FROM ${c} WHERE ${test(c)} ORDER BY ${order(c)}`,
    (c) => `SELECT id, g, w FROM ${c} WHERE ${test(c)} And s = ${int(0, 4)}`,
    (c) => `SELECT TOP ${pick([1, 7, 40])} id, g, w FROM ${c} WHERE ${test(c)} ORDER BY ${order(c)}`,
    (c) => `SELECT TOP ${pick([3, 30])} id, w FROM ${c} WHERE ${test(c)}`,
    (c) => `SELECT g, Count(*), First(w), Last(id) FROM ${c} WHERE ${test(c)} GROUP BY g`,
    (c) => `SELECT Count(*) FROM ${c} WHERE ${test(c)}`,
    (c) => `SELECT DISTINCT w FROM ${c} WHERE ${test(c)}`,
    (c) => `SELECT id, w FROM ${c} WHERE ${test(c)} And w Like "FAC-2025-00*"`,
  ];
  return { query: () => {
    const sql = pick(shapes)(pick(['L', 'T']));
    const simple = !/Count|First|DISTINCT/.test(sql);
    return { sql, filter: simple && r() < 0.25 ? [{ field: 'w', criteria: `Like "FAC-2025-0*"` }] : undefined, sort: simple && r() < 0.2 ? [{ field: pick(['id', 'g', 'w']), dir: pick(['asc', 'desc'] as const) }] : undefined, offset: pick([0, 0, 0, 7, 100]) };
  } };
}

const show = (rows: unknown[][]): string[] => rows.map((x) => x.map((v) => (typeof v === 'bigint' ? String(v) : JSON.stringify(v))).join('|'));
const MODES: { name: string; chars: number; rows: number }[] = [
  { name: 'reference (no pre-filter, no probe)', chars: 0, rows: -1 },
  { name: '20 characters, probe on', chars: 20, rows: 5000 },
  { name: '20 characters, probe ceiling 100', chars: 20, rows: 100 },
];

describe.each(ORDERS)('sort order %s: an In list of texts with a long common beginning gives the rows of the plain form, in order', (order) => {
  it.each(process.env.BASECRAFT_TEXT_IN_LIST_SEED ? [Number(process.env.BASECRAFT_TEXT_IN_LIST_SEED)] : long ? [1, 2, 3, 4] : [1])('seed %i', async (seed) => {
    const g = generator(seed * 17 + ORDERS.indexOf(order)), n = long ? 200 : 30, s = envs.get(order)!.s;
    const tot = { queries: 0, rows: 0, errors: 0 };
    const wide0 = TEXT_PREFIX.wide;
    try {
      for (let i = 0; i < n; i++) {
        const { sql, filter, sort, offset } = g.query();
        const req = { offset, limit: 50, ...(filter ? { filter } : {}), ...(sort ? { sort } : {}) };
        const results: ({ rows: string[]; total: number } | string)[] = [];
        for (const m of MODES) {
          PROBE.rows = m.rows; TEXT_PREFIX.max = m.chars;
          try { const p = await s.pageSource({ kind: 'sql', sql }, req); results.push({ rows: show(p.rows as unknown[][]), total: p.total }); } catch (e) { results.push(String(e)); }
        }
        const label = `#${i} ${sql} ${JSON.stringify({ filter, sort, offset })}`;
        tot.queries++;
        const ref = results[0]!;
        for (const [j, x] of results.entries()) {
          if (typeof ref === 'string' || typeof x === 'string') { expect(typeof ref === 'string' && typeof x === 'string', `error on one form only (${MODES[j]!.name}) ${label}: ${String(typeof ref === 'string' ? ref : x)}`).toBe(true); continue; }
          expect(x.rows, `${MODES[j]!.name} ${label}`).toEqual(ref.rows);
          expect(x.total, `total ${MODES[j]!.name} ${label}`).toBe(ref.total);
        }
        if (typeof ref === 'string') tot.errors++; else tot.rows += ref.rows.length;
      }
    } finally { PROBE.rows = 5000; TEXT_PREFIX.max = 20; }
    expect(tot.errors, JSON.stringify(tot)).toBeLessThan(n / 6);
    expect(tot.rows, JSON.stringify(tot)).toBeGreaterThan(n);
    expect(TEXT_PREFIX.wide - wide0, 'the wide look was taken').toBeGreaterThan(0);
  }, 3_600_000);
});
