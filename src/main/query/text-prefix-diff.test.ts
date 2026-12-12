// The text pre-filter looking at up to 20 characters (compile.ts textPrefilter, TEXT_PREFIX): a random query on codes that share a long prefix, run through Session.pageSource on a LOCAL table, a
// LINKED BaseCraft table and a MIXED query (local joined to linked), a datasheet filter, a sort, an offset: the rows IN THE SAME ORDER and the same total with the pre-filter off (TEXT_PREFIX.max 0)
// and the probe off (the plain bc_* form: the reference), as before this change (3 characters), and with 20 characters, probe on and off. Several sort orders of the base (Turkish: i / I; Swedish...).
// Long run: BASECRAFT_TEXT_PREFIX_DIFF_LONG=1 npx vitest run src/main/query/text-prefix-diff.test.ts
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
import type { FieldFilter } from '../../shared/api';
import type { SortOrderId } from '../../shared/sort-orders';
import { PROBE, TEXT_PREFIX } from './compile';

const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:\\Users\\x', windowsDriveType: () => 3 };
const N = 1500;
const ORDERS: SortOrderId[] = ['general', 'legacy', 'turkish', 'swedish'];
const long = process.env.BASECRAFT_TEXT_PREFIX_DIFF_LONG === '1';

function rng(seed: number) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  return { r, int: (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1)), pick: <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]! };
}
const pad = (n: number, w: number): string => String(n).padStart(w, '0');
const SHORT = ['', 'C', 'CM', 'CMD', ' ', 'c', 'cm', 'F', 'FAC-', 'x'];
const SPECIAL = ['CMD000123é', 'CMD000123e', 'straße-0001', 'STRASSE-0001', 'strasse-0001', 'İstanbul-0001', 'ıstanbul-0001', 'istanbul-0001', 'ISTANBUL-0001', 'Cœur-0001', 'coeur-0001', 'CMD0001\u00002', 'CMD000\u00001', 'ＣＭＤ000123', 'ﬁsh-0001', 'FISH-0001',
  'K1234567', 'k1234567', 'FAC-2025-004²', 'FAC-2025-0042\u0000'];
const TWENTY = 'ABCDEFGHIJKLMNOPQRST';
/** The rows: codes sharing a prefix, a code held by many rows, case / accent / trailing-space variants, texts longer than 20 characters, shorter than the prefix, empty, Null. */
function rows(): (string | number | null)[][] {
  const { r, int, pick } = rng(777);
  const flip = (s: string): string => [...s].map((c) => (r() < 0.3 ? (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()) : c)).join('');
  return Array.from({ length: N }, (_, i) => {
    const x = r();
    const w = x < 0.05 ? null : x < 0.4 ? `CMD${pad(int(0, 3000), 6)}` : x < 0.46 ? 'CMD000123' : x < 0.58 ? `${r() < 0.5 ? flip('FAC-2025-') : 'FAC-2025-'}${pad(int(0, 60), 4)}${r() < 0.2 ? ' '.repeat(int(1, 3)) : ''}`
      : x < 0.68 ? `${TWENTY}${pick(['', 'U', 'UV', pad(int(0, 9), 3), 'x'.repeat(int(1, 12))])}` : x < 0.74 ? `${flip('CMD0001')}${pad(int(0, 99), 2)}${r() < 0.3 ? ' ' : ''}`
      : x < 0.8 ? pick(SPECIAL) : x < 0.86 ? pick(SHORT) : `w${int(0, 300)}x`;
    return [i % 5 === 0 ? null : int(0, 99), int(0, 7), w, r() < 0.05 ? null : int(0, 999) / 10];
  });
}
const LITS = [...new Set([...rows().map((x) => x[2]).filter((x): x is string => typeof x === 'string')])];

interface Env { s: Session; dir: string }
const envs = new Map<SortOrderId, Env>();
beforeAll(() => {
  for (const order of ORDERS) {
    const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bcpfx-')));
    const data = rows();
    const fill = (file: string, name: string): void => {
      const bd = openBaseFile(file, 'write', '0.0.0').db;
      createTable(bd, t(name, [f('id', 'autoNumber'), f('k', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' }), f('g', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' }),
        f('w', 'shortText', { size: 60, indexed: 'yesDuplicates' }), f('cur', 'currency', { indexed: 'yesDuplicates' })]));
      const ins = bd.prepare(`INSERT INTO "${name}" ("k", "g", "w", "cur") VALUES (?, ?, ?, ?)`);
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
  const lit = (): string => {
    const base = pick(LITS), n = int(1, 24), cut = base.slice(0, n);
    const v = pick([cut, cut, cut.toUpperCase(), cut.toLowerCase(), `${cut} `, base, `${base}z`, `${cut}${pick(['é', 'ß', '\u0000', 'x', '0'])}`, `CMD${pad(int(0, 3000), 6)}`, 'CMD000123', `${TWENTY}${pick(['', 'U', '123'])}`]);
    return v.replace(/"/g, '').replace(/\u0000/g, '');
  };
  const pat = (): string => {
    const base = lit(), n = int(1, Math.max(1, base.length));
    return pick([`${base.slice(0, n)}*`, `${base.slice(0, n)}*`, `${base.slice(0, n)}?*`, `${base.slice(0, 3)}*${base.slice(-2)}`, `*${base.slice(-3)}`, `${base.slice(0, n)}`, `${base.slice(0, 4)}?${base.slice(5, 9)}*`, `${base.slice(0, 2)}#*`, `${base.slice(0, n)}[0-9]*`]);
  };
  const leaf = (c: string): string => {
    switch (int(0, 11)) {
      case 0: case 1: return `${c}.w = "${lit()}"`;
      case 2: return `${c}.w In (${Array.from({ length: int(1, 6) }, () => `"${lit()}"`).join(', ')})`;
      case 3: case 4: return `${c}.w Like "${pat()}"`;
      case 5: return `${c}.w = "${lit()}" Or ${c}.w Like "${pat()}"`;
      case 6: return `${c}.w Is Null`;
      case 7: return `${c}.w <> "${lit()}"`;
      case 8: return `${c}.k ${pick(['<', '=', '>='])} ${int(0, 99)}`;
      case 9: return `Len(${c}.w) ${pick(['>', '<', '='])} ${int(1, 25)}`;
      case 10: return `${c}.w >= "${lit()}"`;
      default: return `(${c}.g < ${int(0, 7)} Or ${c}.w = "${lit()}")`;
    }
  };
  const order = (c: string): string => pick([`${c}.w`, `${c}.w DESC`, `${c}.g`, `${c}.g, ${c}.w`, `${c}.cur`, `${c}.id DESC`, `${c}.k, ${c}.id`]);
  const shapes: ((c: string) => string)[] = [
    (c) => `SELECT id, g, w, cur FROM ${c} WHERE ${leaf(c)}`,
    (c) => `SELECT * FROM ${c} WHERE ${leaf(c)} And ${leaf(c)}`,
    (c) => `SELECT id, g, w, cur FROM ${c} WHERE ${leaf(c)} ORDER BY ${order(c)}`,
    (c) => `SELECT TOP ${pick([1, 7, 40])} id, g, w FROM ${c} WHERE ${leaf(c)} ORDER BY ${order(c)}`,
    (c) => `SELECT TOP ${pick([3, 30])} id, g, w FROM ${c} WHERE ${leaf(c)}`,
    (c) => `SELECT DISTINCT w FROM ${c} WHERE ${leaf(c)}${pick(['', ' ORDER BY w'])}`,
    (c) => `SELECT g, ${pick(['First(w)', 'Last(w)', 'Sum(cur)', 'Min(w)', 'Max(w)', 'First(id)', 'Last(id)'])}, Count(*) FROM ${c} WHERE ${leaf(c)} GROUP BY g`,
    (c) => `SELECT ${pick(['First(id)', 'Last(w)', 'First(w)', 'Count(*)', 'Sum(cur)', 'Count(*)'])} FROM ${c} WHERE ${leaf(c)}`,
    (c) => `SELECT id, g, w, Len(w) + 1 AS L, UCase(w) AS U FROM ${c} WHERE ${leaf(c)}${pick(['', ` ORDER BY ${order(c)}`])}`,
    (c) => `SELECT * FROM (SELECT id, g, w FROM ${c} WHERE ${leaf(c)}) AS q${pick(['', ' ORDER BY g'])}`,
    (c) => `SELECT id, w, DLookup("w", "${c}", "id = " & [id]) AS d FROM ${c} WHERE ${leaf(c)}`,
  ];
  const mixed = (): string => pick([
    () => `SELECT L.id, T.id, L.w FROM L INNER JOIN T ON L.id = T.id WHERE ${leaf('L')} And ${leaf('T')}`,
    () => `SELECT L.id, T.w FROM L INNER JOIN T ON L.id = T.id WHERE ${leaf('T')}${pick(['', ' ORDER BY L.w, L.id'])}`,
    () => `SELECT Count(*) FROM L INNER JOIN T ON L.id = T.id WHERE ${leaf('L')}`,
  ])();
  const filterOf = (): FieldFilter[] | undefined => {
    if (r() < 0.6) return undefined;
    return [{ field: 'w', criteria: pick([`= "${lit()}"`, `Like "${pat()}"`, 'Is Not Null', `In ("${lit()}", "${lit()}")`]) }];
  };
  return { query: () => {
    const sql = r() < 0.18 ? mixed() : pick(shapes)(pick(['L', 'T']));
    const simple = !/ JOIN |\(SELECT|Count\(\*\)|First|Last|Sum|Min|Max|DISTINCT|GROUP BY/.test(sql) && !/SELECT \* FROM \(/.test(sql);
    return { sql, filter: simple ? filterOf() : undefined, sort: simple && r() < 0.25 ? [{ field: pick(['id', 'g', 'w']), dir: pick(['asc', 'desc'] as const) }] : undefined, offset: pick([0, 0, 0, 7, 100]) };
  } };
}

const show = (rows: unknown[][]): string[] => rows.map((x) => x.map((v) => (typeof v === 'bigint' ? String(v) : JSON.stringify(v))).join('|'));
const MODES: { name: string; chars: number; rows: number }[] = [
  { name: 'reference (no pre-filter, no probe)', chars: 0, rows: -1 },
  { name: '3 characters, probe on', chars: 3, rows: 5000 },
  { name: '20 characters, probe off', chars: 20, rows: -1 },
  { name: '20 characters, probe on', chars: 20, rows: 5000 },
  // a probe ceiling under the rows a 3-character look reads, so that the long look (cap min(250, rows)) and its keyed form are reached
  { name: '20 characters, probe ceiling 100', chars: 20, rows: 100 },
  { name: '20 characters, probe ceiling 30', chars: 20, rows: 30 },
];

describe.each(ORDERS)('sort order %s: the pre-filter looking at 20 characters gives the rows of the plain form, in order', (order) => {
  it.each(long ? [1, 2, 3, 4] : [1])('seed %i', async (seed) => {
    const g = generator(seed * 31 + ORDERS.indexOf(order)), n = long ? 300 : 90, s = envs.get(order)!.s;
    const tot = { queries: 0, rows: 0, errors: 0 };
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
  }, 3_600_000);
});
