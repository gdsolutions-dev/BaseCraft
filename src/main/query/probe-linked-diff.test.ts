// The probe's keyed form on a LINKED file (a split base): a random one-table query over a linked BaseCraft file or a linked plain SQLite file (with its own extra indexes,
// covering ones included), a datasheet filter, a sort, an offset, run through Session.pageSource with the probe on (PROBE.rows 5000) and off (-1: the plain form), on the same
// session: same rows IN THE SAME ORDER, same total. The keyed form must also have been emitted on the link's connection for a good share of them.
// Long run: BASECRAFT_LINKED_DIFF_LONG=1 npx vitest run src/main/query/probe-linked-diff.test.ts
import { afterAll, beforeAll, describe, expect, it, vi, type MockInstance } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createBaseFile, openBaseFile } from '../db/file-format';
import type { RiskProbe } from '../db/location-risk';
import { addLinks, sourceRows } from '../links/store';
import { createTable } from '../db/schema';
import { Session } from '../session';
import { f, t } from '../../shared/test-fixtures';
import type { FieldFilter } from '../../shared/api';
import type { QueryConn } from './source';
import { COUNT_PROBE, PROBE } from './compile';

const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:\\Users\\x', windowsDriveType: () => 3 };
const KEYED = /\.rowid IN \(SELECT rowid FROM /;
const WORDS = ['abc', 'ABC', 'abc ', 'Cœur', 'coeur', 'Zebra', 'zebra', 'zeb', 'apple', 'Apple', 'z1', 'abd', 'Abc'];
const N = 3000;
/** The rows: codes sharing a prefix (CMD000123), a word held by many rows (WORDS), distinct words, whole and decimal amounts with ties. */
function rows(): (string | number | null)[][] {
  let seed = 4242;
  const rnd = (): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const int_ = (lo: number, hi: number): number => lo + Math.floor(rnd() * (hi - lo + 1));
  return Array.from({ length: N }, (_, i) => {
    const w = rnd() < 0.05 ? null : i % 3 === 0 ? `CMD${String(int_(0, 9999)).padStart(6, '0')}` : i % 3 === 1 ? WORDS[int_(0, WORDS.length - 1)]! : `w${int_(0, 400)}x`;
    return [rnd() < 0.04 ? null : int_(0, 99), rnd() < 0.08 ? null : int_(0, 7), rnd() < 0.08 ? null : int_(0, 9), w, rnd() < 0.04 ? null : int_(0, 999) / 10];
  });
}

type Kind = 'basecraft' | 'sqlite';
let dir: string;
const sessions = {} as Record<Kind, Session>;
const spies: MockInstance[] = [];
const seen: Record<Kind, string[]> = { basecraft: [], sqlite: [] };
const open = (p: string): Session => Session.open(p, { appVersion: '0.0.0', region: 'fr-FR', probe, lockDeps: { now: () => 0 }, sessionId: 'a' });

beforeAll(() => {
  dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bclkdiff-')));
  const data = rows();
  for (const kind of ['basecraft', 'sqlite'] as const) {
    const back = path.join(dir, `${kind}-back.${kind === 'basecraft' ? 'basecraft' : 'sqlite'}`);
    if (kind === 'basecraft') {
      createBaseFile(back, '0.0.0');
      const bd = openBaseFile(back, 'write', '0.0.0').db;
      const int = { numberSize: 'longInteger' as const };
      createTable(bd, t('T', [f('id', 'autoNumber'), f('k', 'number', { ...int, indexed: 'yesDuplicates' }), f('g', 'number', { ...int, indexed: 'yesDuplicates' }), f('b', 'number', int),
        f('w', 'shortText', { size: 20, indexed: 'yesDuplicates' }), f('cur', 'currency', { indexed: 'yesDuplicates' })]));
      const ins = bd.prepare('INSERT INTO "T" ("k", "g", "b", "w", "cur") VALUES (?, ?, ?, ?, ?)');
      bd.exec('BEGIN'); for (const r of data) ins.run(...r); bd.exec('COMMIT');
      bd.close();
    } else {
      const bd = new DatabaseSync(back);
      bd.exec('CREATE TABLE T (id INTEGER PRIMARY KEY, k INTEGER, g INTEGER, b INTEGER, w TEXT, cur REAL); CREATE INDEX ix_k ON T (k); CREATE INDEX ix_w ON T (w); CREATE INDEX ix_cur ON T (cur);'
        + ' CREATE INDEX ix_gb ON T (g, b); CREATE INDEX ix_cover ON T (g, w, b)');
      const ins = bd.prepare('INSERT INTO T (k, g, b, w, cur) VALUES (?, ?, ?, ?, ?)');
      bd.exec('BEGIN'); for (const r of data) ins.run(...r); bd.exec('COMMIT');
      bd.close();
    }
    const fe = path.join(dir, `${kind}.basecraft`);
    createBaseFile(fe, '0.0.0');
    const front = openBaseFile(fe, 'write', '0.0.0').db;
    addLinks(front, fe, kind, back, ['T']);
    front.close();
    sessions[kind] = open(fe);
  }
  for (const kind of ['basecraft', 'sqlite'] as const) {
    const qc = (sessions[kind] as unknown as { qc(): QueryConn }).qc();
    for (const src of sourceRows(qc.front)) {
      const db = qc.dbOf(src.id, false), real = db.prepare.bind(db);
      spies.push(vi.spyOn(db, 'prepare').mockImplementation(((sql: string) => { seen[kind].push(String(sql)); return real(sql); }) as DatabaseSync['prepare']));
    }
  }
});
afterAll(() => {
  PROBE.rows = 5000; COUNT_PROBE.rows = 100_000;
  for (const x of spies) x.mockRestore();
  for (const s of Object.values(sessions)) s.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

function rng(seed: number) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  return { r, int: (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1)), pick: <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]! };
}
function generator(seed: number) {
  const { r, int, pick } = rng(seed);
  const code = (): string => `CMD${String(int(0, 9999)).padStart(6, '0')}`;
  const leaf = (): string => {
    switch (int(0, 17)) {
      case 0: return `k ${pick(['<', '<=', '>', '>=', '='])} ${int(0, 99)}`;
      case 1: return `k Between ${int(0, 99)} And ${int(0, 99)}`;
      case 2: return `k In (${Array.from({ length: int(1, 4) }, () => int(0, 99)).join(', ')})`;
      case 3: return `cur ${pick(['<', '<=', '>', '=', '>='])} ${pick(['0', '5.5', '99.9', '50', '0.3', '8', '12.4'])}`;
      case 4: return `cur Between ${int(0, 99)} And ${int(0, 99)}.${int(0, 9)}`;
      case 5: return `w = "${pick(WORDS)}"`;
      case 6: return `w = "${code()}"`;
      case 7: return `w = "w${int(0, 400)}x"`;
      case 8: return `w In (${Array.from({ length: int(1, 4) }, () => `"${pick([...WORDS, code(), `w${int(0, 400)}x`])}"`).join(', ')})`;
      case 9: return `w Like "${pick(['ab*', 'z*', 'c*', 'zeb*', 'A*', '*c', 'a?c', 'Cœ*', 'CMD0001*', 'CMD00012?', 'CMD*', 'w1*', 'w12?x'])}"`;
      case 10: return `g ${pick(['=', '<', '>'])} ${int(0, 7)}`;
      case 11: return `Len(w) ${pick(['>', '<'])} ${int(1, 9)}`;
      case 12: return `Nz(b, 0) < ${int(1, 9)}`;
      case 13: return `${pick(['w', 'g', 'k'])} Is ${pick(['', 'Not '])}Null`;
      case 14: return `b ${pick(['=', '<>', '<', '>='])} ${int(0, 9)}`;
      case 15: return `w >= "${pick(['a', 'CMD0005', 'z'])}" And w < "${pick(['b', 'CMD0006', 'zz'])}"`;
      case 16: return `w = "${pick(WORDS)}" Or w = "${code()}"`;
      default: return `(k < ${int(0, 99)} Or w = "${pick(WORDS)}")`;
    }
  };
  const where = (): string => Array.from({ length: int(1, 3) }, () => leaf()).join(' And ');
  const order = (): string => pick(['g', 'g DESC', 'w', 'w DESC', 'g, b', 'b DESC, g', 'cur', 'g DESC, w', 'k', 'id DESC', 'b']);
  const cols = (): string => pick(['id, g, w, b', '*', 'id, w', 'g, b, w', 'g, w, b', 'w, cur']);
  const one: (() => string)[] = [
    () => `SELECT ${cols()} FROM T WHERE ${where()}`,
    () => `SELECT id, g, w, b, cur FROM T WHERE ${where()} ORDER BY ${order()}`,
    () => `SELECT TOP ${pick([1, 7, 40])} id, g, w, b FROM T WHERE ${where()} ORDER BY ${order()}`,
    () => `SELECT TOP ${pick([3, 30])} id, g, w, b FROM T WHERE ${where()}`,
    () => `SELECT TOP ${pick([5, 50])} PERCENT id, g, w, b FROM T WHERE ${where()}${pick(['', ` ORDER BY ${order()}`])}`,
    () => `SELECT DISTINCT ${pick(['w', 'g, w', 'g', 'w, b'])} FROM T WHERE ${where()}${pick(['', ' ORDER BY w'])}`,
    () => `SELECT g, ${pick(['First(w)', 'Last(w)', 'Sum(cur)', 'Min(w)', 'Max(w)', 'First(id)', 'Last(id)'])}, Count(*) FROM T WHERE ${where()} GROUP BY g`,
    () => `SELECT ${pick(['First(id)', 'Last(w)', 'First(w)', 'Count(*)', 'Sum(cur)'])} FROM T WHERE ${where()}`,
    () => `SELECT id, g, w, Len(w) + 1 AS L, UCase(w) AS U FROM T WHERE ${where()}${pick(['', ` ORDER BY ${order()}`])}`,
    () => `SELECT * FROM (SELECT id, g, w, b FROM T WHERE ${where()}) AS q${pick(['', ' ORDER BY g'])}`,
    () => `SELECT id, g, w FROM T WHERE ${where()} And id In (SELECT id FROM T WHERE ${where()})`,
    () => `SELECT id, g, w, DLookup("w", "T", "id = " & [id]) AS d, DCount("*", "T", "g = " & Nz([g], 0)) AS n FROM T WHERE ${where()}`,
    () => `SELECT id, g, w FROM T WHERE ${where()} UNION ALL SELECT id, g, w FROM T WHERE ${where()}`,
  ];
  const filterOf = (fields: string[]): FieldFilter[] | undefined => {
    if (r() < 0.55 || !fields.length) return undefined;
    const out: FieldFilter[] = [];
    const n = int(1, 2);
    for (let i = 0; i < n; i++) {
      const field = pick(fields);
      const criteria = field === 'w' ? pick([`= "${pick(WORDS)}"`, `Like "${pick(['ab*', 'z*', 'CMD0*'])}"`, 'Is Not Null', `In ("${pick(WORDS)}", "${code()}")`])
        : pick([`= ${int(0, 9)}`, `> ${int(0, 9)}`, `Between ${int(0, 5)} And ${int(5, 9)}`, 'Is Null', 'Is Not Null']);
      if (!out.some((x) => x.field === field)) out.push({ field, criteria });
    }
    return out;
  };
  return { query: () => { const sql = pick(one)(), head = sql.split(' FROM')[0]!.replace(/\([^)]*\)/g, ''), fields = ['id', 'g', 'w', 'b'].filter((x) => head.includes('*') || new RegExp(`(^|[ ,])${x}([ ,]|$)`).test(head));   // the fields the select list shows
      return { sql, filter: filterOf(fields), sort: r() < 0.25 && fields.length ? [{ field: pick(fields), dir: pick(['asc', 'desc'] as const) }] : undefined, offset: pick([0, 0, 0, 7, 100]) }; } };
}

const show = (rows: unknown[][]): string[] => rows.map((r) => r.map((x) => (typeof x === 'bigint' ? String(x) : JSON.stringify(x))).join('|'));
const long = process.env.BASECRAFT_LINKED_DIFF_LONG === '1';

describe.each(['basecraft', 'sqlite'] as const)('a linked %s file: the probe on and off give the same rows in the same order', (kind) => {
  it.each(long ? [1, 2, 3, 4, 5] : [1, 2])('seed %i', async (seed) => {
    const g = generator(seed * 7 + (kind === 'sqlite' ? 1 : 0)), n = long ? 400 : 120;
    const tot = { queries: 0, keyed: 0, rows: 0, errors: 0 };
    try {
      for (let i = 0; i < n; i++) {
        const { sql, filter, sort, offset } = g.query();
        const req = { offset, limit: 50, ...(filter ? { filter } : {}), ...(sort ? { sort } : {}) };
        const go = async (rows: number): Promise<{ rows: string[]; total: number; sql: string[] } | string> => {
          PROBE.rows = rows; COUNT_PROBE.rows = rows;
          seen[kind].length = 0;
          try {
            const p = await sessions[kind].pageSource({ kind: 'sql', sql }, req);
            return { rows: show(p.rows as unknown[][]), total: p.total, sql: [...seen[kind]] };
          } catch (e) { return String(e); }
        };
        const on = await go(5000), off = await go(-1);
        const label = `#${i} ${sql} ${JSON.stringify({ filter, sort, offset })}`;
        tot.queries++;
        if (typeof on === 'string' || typeof off === 'string') { expect(on === off || (typeof on === 'string' && typeof off === 'string'), `error on one form only ${label}: ${String(typeof on === 'string' ? on : off)}`).toBe(true); tot.errors++; continue; }
        expect(on.rows, label).toEqual(off.rows);
        expect(on.total, `total ${label}`).toBe(off.total);
        tot.rows += on.rows.length;
        if (on.sql.some((s) => KEYED.test(s))) tot.keyed++;
        expect(off.sql.some((s) => KEYED.test(s)), `no keyed form with the probe off ${label}`).toBe(false);
      }
    } finally { PROBE.rows = 5000; COUNT_PROBE.rows = 100_000; }
    // a linked plain SQLite file: its fields are `external` (another tool's rows: no proof of what a column holds), so the plain form, whatever the probe answers
    if (kind === 'basecraft') expect(tot.keyed, JSON.stringify(tot)).toBeGreaterThan(n / 20); else expect(tot.keyed, JSON.stringify(tot)).toBe(0);
    expect(tot.errors, JSON.stringify(tot)).toBeLessThan(n / 6);
    expect(tot.rows).toBeGreaterThan(0);
  }, 900_000);
});
