// Stored sort keys (sort-keys.ts): kept by every write path, and what they answer is what the sort of every row answers.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { RiskProbe } from './location-risk';
import { Session } from '../session';
import { registerFunctions } from './file-format';
import { previewText } from '../import/text-import';
import en from '../../shared/i18n/en.json';
import { f, t } from '../../shared/test-fixtures';
import { localeInfo } from '../../shared/locale-format';
import { tableDesign } from './schema';
import { insertRow } from './write-layer';
import { readRowIds, readRows } from './rows';
import { ctx } from './text-keys';
import { flushSortKeys, readKeyPage, recordSortRow, sortKeysUsable } from './sort-keys';
import { inTransaction } from './tx';
import { pageQuerySource } from '../query/source';
import { COUNT_PROBE, PROBE } from '../query/compile';

const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:\\Users\\x', windowsDriveType: () => 3 };
let dir: string;
let file: string;
let session: Session;
let db: DatabaseSync;
const info = localeInfo('en-US');

const POOL = ['abc', 'ABC', 'Abc', 'abç', 'ABÇ', 'zoe', 'Zoé', 'Zoe', 'a', 'a ', ' a', 'ß', 'ss', 'Éric', 'eric', 'Eric', 'o', 'O', 'œuf', 'oeuf', 'x-1', 'x1', 'x 1', '10', '9', '2'];
function rng(seed: number): () => number { let s = seed; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; }
const word = (r: () => number): string | null => (r() < 0.12 ? null : r() < 0.7 ? POOL[Math.floor(r() * POOL.length)]! : Array.from({ length: 1 + Math.floor(r() * 5) }, () => 'abcéEÉzZ'[Math.floor(r() * 8)]).join(''));

beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcsk-'));
  file = path.join(dir, 'test.basecraft');
  session = Session.create(file, { appVersion: '0.0.0', region: 'en-US', probe, sessionId: 'a' });
  db = (session as unknown as { db: DatabaseSync }).db;
  await session.saveTable({ originalName: null, design: t('T', [f('N', 'autoNumber'), f('Nom', 'shortText', { indexed: 'yesDuplicates' }), f('Autre', 'shortText')]), mapping: [], allowDataLoss: false });
  await session.saveTable({ originalName: null, design: t('K', [f('Id', 'number', { numberSize: 'longInteger', primaryKey: true, indexed: 'yesNoDuplicates' }), f('Code', 'shortText', { primaryKey: false, indexed: 'yesDuplicates' })]), mapping: [], allowDataLoss: false });
});
afterEach(() => { session.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const fill = async (n: number, seed = 1, table = 'T', field = 'Nom'): Promise<void> => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) await session.insert(table, { ...(table === 'K' ? { Id: i + 1 } : {}), [field]: word(r) } as never, true);
};
/** every row has its key (the very one the functions give now), and no key is left without its row */
function good(table = 'T', field = 'Nom'): void {
  const q = (s: string) => Number((db.prepare(s).get(table, field) as { c: number | bigint }).c);
  const bad = q(`SELECT count(*) AS c FROM "${table}" t WHERE NOT EXISTS (SELECT 1 FROM bc_sortkeys k WHERE k.tbl = ?1 AND k.fld = ?2 AND k.rid = t.rowid
    AND CASE k.n WHEN 0 THEN t."${field}" IS NULL ELSE typeof(t."${field}") = 'text' AND k.sk IS bc_skey(t."${field}") AND k.gk IS bc_gkey(t."${field}") END)`);
  const extra = q(`SELECT count(*) AS c FROM bc_sortkeys k WHERE k.tbl = ?1 AND k.fld = ?2 AND k.rid NOT IN (SELECT rowid FROM "${table}")`);
  expect({ bad, extra }).toEqual({ bad: 0, extra: 0 });
  expect(q(`SELECT count(*) AS c FROM bc_sortkeys WHERE tbl = ?1 AND fld = ?2`)).toBe(q(`SELECT count(*) AS c FROM "${table}" WHERE ?1 = ?1 AND ?2 = ?2`));
}
/** the order of a sort of every row (rows.ts orderBy, the statement before the keys) */
const oracle = (dir: 'asc' | 'desc', table = 'T', field = 'Nom'): number[] =>
  (db.prepare(`SELECT rowid AS r FROM "${table}" ORDER BY bc_okey("${field}") ${dir.toUpperCase()} NULLS ${dir === 'asc' ? 'FIRST' : 'LAST'}, bc_gkey("${field}") ${dir.toUpperCase()}, rowid ${dir.toUpperCase()}`).all() as { r: number }[]).map((x) => Number(x.r));
const without = <R>(table: string, run: () => R): R => { const c = ctx(db); const was = c.dirty.get(table); c.dirty.set(table, true); try { return run(); } finally { c.dirty.set(table, was ?? false); } };
const ids = (dir: 'asc' | 'desc', offset: number, limit: number, table = 'T', field = 'Nom'): number[] => readRowIds(db, tableDesign(db, table), { offset, limit, sort: { field, dir } } as never, 'en-US');

describe('maintenance', () => {
  it('keys follow insert, update and delete', async () => {
    await fill(120);
    good();
    const rows = db.prepare('SELECT rowid AS r FROM T ORDER BY rowid').all() as { r: number }[];
    for (let i = 0; i < 30; i++) await session.update('T', rows[i * 3]!.r, { Nom: i % 4 === 0 ? null : `new ${i}` });
    good();
    await session.delete('T', rows.slice(0, 60, ).filter((_, i) => i % 2).map((x) => x.r));
    good();
    await session.insert('T', { Nom: 'late' }, true);
    good();
  });
  it('rows added in bulk (insertMany, an append query) have their keys, with the plain lane of a bulk write', async () => {
    await fill(20);
    const r = rng(7);
    await session.insertMany('T', Array.from({ length: 60 }, () => ({ Nom: word(r) })) as never);
    good();
    session.setContentEnabled(session.activeContent().fingerprint, true);
    await session.runAction({ kind: 'sql', sql: 'INSERT INTO T (Nom) SELECT Nom FROM T WHERE N < 40' }, {}, { skipFailures: false, replaceTable: false });
    good();
    await session.runAction({ kind: 'sql', sql: 'UPDATE T SET Nom = Nom & "x" WHERE N < 30' }, {}, { skipFailures: false, replaceTable: false });
    good();
    expect(ids('asc', 0, 200)).toEqual(oracle('asc').slice(0, 200));
  });
  it('a write that is rolled back leaves the keys as they were', async () => {
    await fill(40);
    db.exec('BEGIN');
    await insertRow(db, tableDesign(db, 'T'), { Nom: 'gone' }, info);
    db.exec('ROLLBACK');
    good();
    expect(db.prepare("SELECT count(*) AS c FROM bc_sortkeys WHERE tbl = 'T' AND fld = 'Nom'").get()).toEqual({ c: 40 });
  });
  it('a key that is the rowid carries the keys of its row along', async () => {
    await fill(25, 3, 'K', 'Code');
    good('K', 'Code');
    await session.update('K', 5, { Id: 900 });
    good('K', 'Code');
    expect(ids('asc', 0, 100, 'K', 'Code')).toEqual(oracle('asc', 'K', 'Code'));
  });
  it('another connection\'s write: not served until the keys are made again, and the answer is the same', async () => {
    await fill(60);
    expect(sortKeysUsable(db, 'T', 'Nom')).toBe(true);
    const other = new DatabaseSync(file);
    other.exec("INSERT INTO T (Nom) VALUES ('Aaa'), (NULL), ('zzz')");
    other.close();
    expect(sortKeysUsable(db, 'T', 'Nom')).toBe(false);
    expect(readKeyPage(db, 'T', 'Nom', 'asc', 0, 10, { ties: 'follow' })).toBeUndefined();
    expect(ids('asc', 0, 200)).toEqual(oracle('asc'));
    await session.insert('T', { Nom: 'next' }, true); // the next write builds them again
    good();
    expect(sortKeysUsable(db, 'T', 'Nom')).toBe(true);
    expect(ids('desc', 0, 200)).toEqual(oracle('desc'));
  });
  it('a table that the file holds without keys is read as it always was', async () => {
    await fill(30);
    db.exec('DELETE FROM bc_sortkeys');
    expect(ids('asc', 0, 50)).toEqual(oracle('asc'));
  });
});

describe('datasheet sorts', () => {
  for (const analyze of [false, true]) {
    it(`ids, both directions, any page${analyze ? ' (ANALYZEd)' : ''}`, async () => {
      await fill(260, 7);
      if (analyze) db.exec('ANALYZE');
      for (const dir of ['asc', 'desc'] as const) {
        const all = oracle(dir);
        expect(readKeyPage(db, 'T', 'Nom', dir, 0, 5, { ties: 'follow' })).toBeDefined();
        expect(ids(dir, 0, 400)).toEqual(all);
        for (const [o, l] of [[0, 25], [25, 25], [100, 60], [255, 40], [300, 10]] as const) expect(ids(dir, o, l)).toEqual(all.slice(o, o + l));
      }
    });
  }
  it('rows, and paging forward and backward with inserts between', async () => {
    await fill(150, 11);
    const r = rng(5);
    let o = 0;
    const page = (dir: 'asc' | 'desc', off: number) => readRows(db, tableDesign(db, 'T'), { offset: off, limit: 20, sort: { field: 'Nom', dir } } as never, 'en-US').rows.map((x) => Number(x.rowid));
    for (const dir of ['asc', 'desc'] as const) {
      for (o = 0; o < 140; o += 20) { expect(page(dir, o)).toEqual(oracle(dir).slice(o, o + 20)); await session.insert('T', { Nom: word(r) }, true); }
      for (; o >= 0; o -= 20) { expect(page(dir, o)).toEqual(oracle(dir).slice(o, o + 20)); await session.insert('T', { Nom: word(r) }, true); }
    }
    good();
  });
  it('a filtered sort is read as it always was', async () => {
    await fill(80, 2);
    const p = readRowIds(db, tableDesign(db, 'T'), { offset: 0, limit: 100, sort: { field: 'Nom', dir: 'asc' }, filter: [{ field: 'Nom', criteria: 'Like "a*"' }] } as never, 'en-US');
    expect(p.every((x) => (db.prepare('SELECT Nom FROM T WHERE rowid = ?').get(x) as { Nom: string | null }).Nom?.toLowerCase().startsWith('a'))).toBe(true);
  });
});

describe('query sorts', () => {
  let seq = 0;
  const run = (sql: string, req: { offset: number; limit: number; count?: false }, params?: Record<string, string>) => pageQuerySource(db, { kind: 'sql', sql }, { ...req, ...(params && { params }) }, { info, writeSeq: () => ++seq });
  const both = (sql: string, req: { offset: number; limit: number; count?: false }) => {
    const served = run(sql, req).rows;
    const plain = without('T', () => run(sql, req).rows);
    expect(served).toEqual(plain);
    return served;
  };
  for (const analyze of [false, true]) {
    it(`first pages, last pages and TOP n, both directions${analyze ? ' (ANALYZEd)' : ''}`, async () => {
      await fill(300, 21);
      if (analyze) db.exec('ANALYZE');
      for (const d of ['', ' DESC']) {
        for (const [offset, limit] of [[0, 50], [100, 50], [250, 80], [290, 50]] as const) both(`SELECT * FROM T ORDER BY Nom${d}`, { offset, limit });
        both(`SELECT * FROM T ORDER BY Nom${d}`, { offset: 280, limit: 50 });
        for (const n of [1, 3, 10, 40, 400]) both(`SELECT TOP ${n} * FROM T ORDER BY Nom${d}`, { offset: 0, limit: 500 });
        both(`SELECT TOP 5 N, Nom FROM T ORDER BY Nom${d}`, { offset: 0, limit: 20 });
      }
    });
  }
  it('the keys are what answers (the statement reads bc_sortkeys), and a table without them is not an error', async () => {
    await fill(50, 4);
    let seen = '';
    const stmt = db.prepare;
    // the compiled statement names the key table only when the keys can be trusted
    const sql = (): string => { seen = ''; (db as unknown as { prepare: unknown }).prepare = function (this: DatabaseSync, s: string) { seen += s; return stmt.call(this, s); }; try { run('SELECT * FROM T ORDER BY Nom', { offset: 0, limit: 5, count: false }); } finally { (db as unknown as { prepare: unknown }).prepare = stmt; } return seen; };
    expect(sql()).toContain('bc_sortkeys');
    expect(without('T', sql)).not.toContain('"bcx_k"');
  });
  it('a text equality: the rows and the count are those of the plain statement, whichever the spelling', async () => {
    await fill(300, 33);
    await session.insert('T', { Nom: '' }, true);
    const values = ['abc', 'ABC', 'abç', 'a', 'a ', ' a', 'ß', 'SS', 'zoe', 'Zoé', 'eric', 'ÉRIC', 'œuf', 'OEUF', 'x1', '10', '', 'nothing', "o'o"];
    for (const v of values) {
      const lit = v.replace(/'/g, "''");
      for (const sql of [`SELECT * FROM T WHERE Nom = '${lit}'`, `SELECT N, Nom FROM T WHERE '${lit}' = Nom`, `SELECT * FROM T WHERE Nom = '${lit}' AND N > 20`, 'SELECT * FROM T WHERE Nom = [v]']) {
        const p = sql.includes('[v]') ? { v } : undefined;
        for (const req of [{ offset: 0, limit: 50 }, { offset: 0, limit: 0 }, { offset: 3, limit: 5 }]) {
          const a = run(sql, req, p), plain = without('T', () => run(sql, req, p));
          expect({ rows: a.rows, total: a.total }).toEqual({ rows: plain.rows, total: plain.total });
        }
      }
    }
    const counts = values.map((v) => run(`SELECT * FROM T WHERE Nom = '${v.replace(/'/g, "''")}'`, { offset: 0, limit: 0 }).total);
    expect(counts.some((n) => n > 1)).toBe(true);
  });
  it('the equality is read from the keys, and from the table when they cannot be trusted', async () => {
    await fill(50, 8);
    const spy = (fn: () => void): string => { let seen = ''; const prep = db.prepare; (db as unknown as { prepare: unknown }).prepare = function (this: DatabaseSync, s: string) { seen += s; return prep.call(this, s); }; try { fn(); } finally { (db as unknown as { prepare: unknown }).prepare = prep; } return seen; };
    const go = () => run("SELECT * FROM T WHERE Nom = 'abc'", { offset: 0, limit: 0 });
    expect(spy(go)).toContain('bcx_k');
    expect(without('T', () => spy(go))).not.toContain('bcx_k');
  });
  it('the count through the pre-filter (no keys) is the count of the scan', async () => {
    await fill(400, 5);
    const was = { ...PROBE }, wasCount = { ...COUNT_PROBE };
    try {
      for (const v of ['abc', 'Zoé', 'a', 'x1']) {
        const sql = `SELECT * FROM T WHERE Nom = '${v}'`;
        const scan = without('T', () => { PROBE.rows = 0; COUNT_PROBE.rows = 0; return run(sql, { offset: 0, limit: 0 }).total; });
        PROBE.rows = 0; COUNT_PROBE.rows = 100_000; COUNT_PROBE.ratio = 1;
        const pre = without('T', () => run(sql, { offset: 0, limit: 0 }).total);
        expect(pre).toBe(scan);
      }
    } finally { Object.assign(PROBE, was); Object.assign(COUNT_PROBE, wasCount); }
  });
  it('after a write the answer follows it', async () => {
    await fill(60, 9);
    both('SELECT * FROM T ORDER BY Nom', { offset: 0, limit: 100 });
    await session.insert('T', { Nom: 'Aaa' }, true);
    await session.update('T', 3, { Nom: null });
    await session.delete('T', [4, 5]);
    both('SELECT * FROM T ORDER BY Nom DESC', { offset: 0, limit: 100 });
    both('SELECT TOP 7 * FROM T ORDER BY Nom', { offset: 0, limit: 100 });
  });
});

describe('what changes the base around the keys', () => {
  let seq = 0;
  const run = (sql: string, req: { offset: number; limit: number; count?: false }) => pageQuerySource(db, { kind: 'sql', sql }, req, { info, writeSeq: () => ++seq });
  /** the served answers (query pages, TOP n, equality, datasheet ids) are the keyless ones; the table is served when `served` says so */
  const compare = (table: string, field: string, served: boolean | null = true): void => {
    for (const d of ['', ' DESC']) {
      for (const [offset, limit] of [[0, 30], [20, 30], [150, 100]] as const) {
        const sql = `SELECT * FROM ${table} ORDER BY ${field}${d}`;
        expect(run(sql, { offset, limit }).rows, sql).toEqual(without(table, () => run(sql, { offset, limit }).rows));
        const dir = d ? 'desc' : 'asc';
        expect(ids(dir, offset, limit, table, field), `${table} ${dir}`).toEqual(without(table, () => ids(dir, offset, limit, table, field)));
      }
      for (const n of [1, 5, 17]) { const sql = `SELECT TOP ${n} * FROM ${table} ORDER BY ${field}${d}`; expect(run(sql, { offset: 0, limit: 100 }).rows, sql).toEqual(without(table, () => run(sql, { offset: 0, limit: 100 }).rows)); }
    }
    for (const v of POOL.slice(0, 10).concat(['nothing', 'ABC ', 'AB'])) {
      const sql = `SELECT * FROM ${table} WHERE ${field} = '${v.replace(/'/g, "''")}'`;
      const a = run(sql, { offset: 0, limit: 50 });
      expect(a.rows, sql).toEqual(without(table, () => run(sql, { offset: 0, limit: 50 }).rows));
      expect(a.total, sql).toEqual(without(table, () => run(sql, { offset: 0, limit: 50 }).total));
    }
    if (served !== null) expect(sortKeysUsable(db, table, field), `${table}.${field} served`).toBe(served);
  };
  const design = (table: string) => tableDesign(db, table);
  const alter = async (from: string, edit: (d: ReturnType<typeof design>) => void) => {
    const d = design(from); edit(d);
    return session.saveTable({ originalName: from, design: d, mapping: d.fields.map((x) => ({ name: x.name, sourceName: x.name })), allowDataLoss: true });
  };

  it('a connection whose functions follow another order than the file (a linked data file) neither serves nor keeps keys', async () => {
    await fill(80, 12);
    compare('T', 'Nom');
    registerFunctions(db, 'czech');
    expect(sortKeysUsable(db, 'T', 'Nom')).toBe(false);
    for (const d of ['', ' DESC']) { const sql = `SELECT * FROM T ORDER BY Nom${d}`; expect(run(sql, { offset: 0, limit: 100 }).rows).toEqual(without('T', () => run(sql, { offset: 0, limit: 100 }).rows)); }
    await session.insert('T', { Nom: 'ch' }, true);
    expect(ctx(db).dirty.get('T')).toBe(true); // the key it could not make in the file's order is not left half true
    registerFunctions(db); // its own order again: the keys are made again at the next write, never served before
    expect(sortKeysUsable(db, 'T', 'Nom')).toBe(false);
  });
  it('a key that is not its value\'s, or a hole in the keys, is found before a page is served', async () => {
    await fill(120, 13);
    compare('T', 'Nom');
    const last = db.prepare('SELECT rid FROM bc_sortkeys WHERE tbl = ? AND fld = ? ORDER BY n DESC, sk DESC, gk DESC LIMIT 1').get('T', 'Nom') as { rid: number };
    db.prepare("UPDATE bc_sortkeys SET sk = 'zzzzzzzz' WHERE tbl = 'T' AND fld = 'Nom' AND rid = ?").run(last.rid); // a key that is not its row's, at the end of the order a last page reads
    expect(sortKeysUsable(db, 'T', 'Nom')).toBe(false);
    expect(ctx(db).dirty.get('T')).toBe(true);
    await session.insert('T', { Nom: 'late' }, true); // the next write makes them again
    good(); compare('T', 'Nom');
    const mid = db.prepare('SELECT rid FROM bc_sortkeys WHERE tbl = ? AND fld = ? ORDER BY rid LIMIT 1 OFFSET 60').get('T', 'Nom') as { rid: number };
    const o = new DatabaseSync(file); o.exec(`DELETE FROM bc_sortkeys WHERE tbl = 'T' AND fld = 'Nom' AND rid = ${mid.rid}`); o.close(); // another program's write: it is seen by the change counter
    expect(sortKeysUsable(db, 'T', 'Nom')).toBe(false);
    compare('T', 'Nom', false);
  });
  it('an update-only or delete-only session makes the keys again after another program\'s write', async () => {
    await fill(60, 14);
    session.close();
    const o = new DatabaseSync(file); o.exec(`UPDATE T SET Nom = 'ZZtop' WHERE rowid = 5`); o.close();
    session = Session.open(file, { appVersion: '0.0.0', region: 'en-US', probe, sessionId: 'a' } as never);
    db = (session as unknown as { db: DatabaseSync }).db;
    await session.update('T', 7, { Autre: 'q' });
    good(); compare('T', 'Nom');
    session.close();
    const p = new DatabaseSync(file); p.exec(`UPDATE T SET Nom = 'YYtop' WHERE rowid = 6`); p.close();
    session = Session.open(file, { appVersion: '0.0.0', region: 'en-US', probe, sessionId: 'a' } as never);
    db = (session as unknown as { db: DatabaseSync }).db;
    await session.delete('T', [9]);
    good(); compare('T', 'Nom');
  });
  it('a key of a middle row changed outside a transaction is made at once, never dropped', async () => {
    await fill(120, 17);
    compare('T', 'Nom');
    expect(db.isTransaction).toBe(false);
    const mid = db.prepare('SELECT rid FROM bc_sortkeys WHERE tbl = ? AND fld = ? ORDER BY n, sk, gk, rid LIMIT 1 OFFSET 60').get('T', 'Nom') as { rid: number };
    db.prepare("UPDATE T SET Nom = 'mmm-moved' WHERE rowid = ?").run(mid.rid);
    recordSortRow(db, 'T', mid.rid, ['Nom']); // an autocommit write: no transaction to flush the note before
    compare('T', 'Nom');
    expect(db.prepare("SELECT count(*) AS c FROM T WHERE Nom = 'mmm-moved'").get()).toEqual({ c: 1 });
  });
  const keyOf = (id: number) => (db.prepare("SELECT sk FROM bc_sortkeys WHERE tbl = 'T' AND fld = 'Nom' AND rid = ?").get(id) as { sk: unknown } | undefined)?.sk;
  const skOf = (id: number) => (db.prepare('SELECT bc_skey(Nom) AS k FROM T WHERE rowid = ?').get(id) as { k: unknown }).k;
  const rid = (n: number) => Number((db.prepare('SELECT rowid AS r FROM T ORDER BY rowid LIMIT 1 OFFSET ?').get(n) as { r: number }).r);
  it('a script savepoint rolled back after a read flushed the keys leaves the keys of the rows as they are', async () => {
    await fill(60, 18);
    compare('T', 'Nom');
    session.scriptTransaction('begin');
    const a = rid(10);
    await session.update('T', a, { Nom: 'Zzzzz' });
    session.scriptTransaction('begin'); // a savepoint
    run('SELECT * FROM T ORDER BY Nom', { offset: 0, limit: 10 }); // flushes the note of A inside the savepoint
    session.scriptTransaction('rollback'); // ROLLBACK TO: A's new value stays, so does its key
    expect(keyOf(a)).toEqual(skOf(a));
    compare('T', 'Nom');
    session.scriptTransaction('commit');
    expect(keyOf(a)).toEqual(skOf(a));
    compare('T', 'Nom');
  });
  it('a write that fails inside a savepoint after a flush undoes its keys with its rows, and the earlier writes keep theirs', async () => {
    await fill(60, 19);
    session.scriptTransaction('begin');
    const a = rid(10), b = rid(20);
    await session.update('T', a, { Nom: 'Zzzzz' });
    expect(() => inTransaction(db, () => {
      db.prepare("UPDATE T SET Nom = 'Yyyyy' WHERE rowid = ?").run(b); recordSortRow(db, 'T', b, ['Nom']);
      run('SELECT * FROM T ORDER BY Nom', { offset: 0, limit: 10 }); // flushes B's key inside the savepoint
      throw new Error('refused');
    })).toThrow('refused');
    expect(keyOf(a)).toEqual(skOf(a));
    expect(keyOf(b)).toEqual(skOf(b));
    compare('T', 'Nom');
    session.scriptTransaction('commit');
    compare('T', 'Nom');
  });
  it('notes of a table that lost its rule are skipped, the table is not marked dirty', async () => {
    await fill(30, 20);
    session.scriptTransaction('begin');
    recordSortRow(db, 'T', rid(3), ['Nom']);
    db.exec("UPDATE bc_tables SET props = json_remove(props, '$.sortKeys') WHERE name = 'T'");
    ctx(db).rules.clear();
    flushSortKeys(db);
    expect(ctx(db).dirty.get('T') ?? false).toBe(false);
    session.scriptTransaction('rollback');
  });
  it('a writer of an older BaseCraft keeps the commit counter in step but not the sort keys: its mid-table update is found at the next opening', async () => {
    await fill(300, 21);
    compare('T', 'Nom');
    const at = (n: number) => db.prepare('SELECT rid, (SELECT Nom FROM T WHERE rowid = rid) AS v FROM bc_sortkeys WHERE tbl = ? AND fld = ? ORDER BY n, sk, gk, rid LIMIT 1 OFFSET ?');
    const from = at(0).get('T', 'Nom', 150) as { rid: number; v: string }, to = at(0).get('T', 'Nom', 100) as { rid: number; v: string };
    session.close();
    // what 5789b7e0 does at a commit: the rows, then bc_keys_state stamped with the counter this commit leaves; it never touches bc_sortkeys
    const o = new DatabaseSync(file);
    const counter = () => { const b = Buffer.alloc(4); const fd = fs.openSync(file, 'r'); try { fs.readSync(fd, b, 0, 4, 24); } finally { fs.closeSync(fd); } return b.readUInt32BE(0); };
    o.exec('BEGIN IMMEDIATE');
    o.prepare('UPDATE T SET Nom = ? WHERE rowid = ?').run(to.v + 'x', from.rid); // the key moves from the middle of the order to another place in the middle: same count, same ends
    o.prepare('UPDATE bc_keys_state SET counter = ? WHERE id = 1').run(counter() + 1);
    o.exec('COMMIT');
    expect(counter()).toBe((o.prepare('SELECT counter FROM bc_keys_state WHERE id = 1').get() as { counter: number }).counter); // the old writer's counters agree
    o.close();
    session = Session.open(file, { appVersion: '0.0.0', region: 'en-US', probe, sessionId: 'a' } as never);
    db = (session as unknown as { db: DatabaseSync }).db;
    good(); compare('T', 'Nom');
  });
  it('a Compact of an older BaseCraft restarts the counter, which then climbs back to the sort stamp: the stamp is still found stale', async () => {
    await fill(300, 22);
    compare('T', 'Nom');
    const counter = () => { const b = Buffer.alloc(4); const fd = fs.openSync(file, 'r'); try { fs.readSync(fd, b, 0, 4, 24); } finally { fs.closeSync(fd); } return b.readUInt32BE(0); };
    session.close();
    const stamped = counter(); // the counter the sort stamp holds
    // 5789b7e0's Compact: VACUUM INTO a copy (the counter starts again at 1, the schema cookie is the source's plus one, every table is carried, bc_sortkeys_state too)
    const o = new DatabaseSync(file); registerFunctions(o);
    const copy = file + '.vac'; o.prepare('VACUUM INTO ?').run(copy); o.close();
    fs.copyFileSync(copy, file); fs.rmSync(copy);
    const x = new DatabaseSync(file); registerFunctions(x);
    const commit = (sql?: string): void => { x.exec('BEGIN IMMEDIATE'); if (sql) x.exec(sql); x.exec(`UPDATE bc_keys_state SET counter = ${counter() + 1} WHERE id = 1`); x.exec('COMMIT'); };
    const mid = x.prepare('SELECT rid, (SELECT Nom FROM T WHERE rowid = rid) AS v FROM bc_sortkeys WHERE tbl = ? AND fld = ? ORDER BY n, sk, gk, rid LIMIT 1 OFFSET ?');
    const from = mid.get('T', 'Nom', 150) as { rid: number }, to = mid.get('T', 'Nom', 100) as { v: string };
    commit(`UPDATE T SET Nom = '${to.v}x' WHERE rowid = ${from.rid}`); // the old writer's mid-order update
    while (counter() < stamped) commit(); // plain writes, until the counter is the stamped one again
    expect(counter()).toBe(stamped);
    x.close();
    session = Session.open(file, { appVersion: '0.0.0', region: 'en-US', probe, sessionId: 'a' } as never);
    db = (session as unknown as { db: DatabaseSync }).db;
    good(); compare('T', 'Nom');
  });
  it('a design save then an app killed before the close: the next opening finds the keys stamped and rebuilds nothing', async () => {
    await fill(120, 24);
    compare('T', 'Nom');
    await alter('T', (d) => { d.fields.find((x) => x.name === 'Nom')!.props.size = 40; });
    compare('T', 'Nom');
    const counter = (p: string) => { const b = Buffer.alloc(4); const fd = fs.openSync(p, 'r'); try { fs.readSync(fd, b, 0, 4, 24); } finally { fs.closeSync(fd); } return b.readUInt32BE(0); };
    const killed = file + '-killed.basecraft', closed = file + '-closed.basecraft';
    fs.copyFileSync(file, killed); // the file as the design save's commit left it: the session never closed, nothing stamped it afterwards
    session.close(); // the same file closed as it should: stamped
    fs.copyFileSync(file, closed);
    // the opening of each: how many commits it makes (a rebuild of the keys is one more than an opening of a stamped file)
    const opened = (p: string): number => {
      const before = counter(p);
      const s2 = Session.open(p, { appVersion: '0.0.0', region: 'en-US', probe, sessionId: 'b' } as never);
      const after = counter(p); s2.close();
      return after - before;
    };
    expect(opened(killed)).toBe(opened(closed));
    session = Session.open(file, { appVersion: '0.0.0', region: 'en-US', probe, sessionId: 'a' } as never);
    db = (session as unknown as { db: DatabaseSync }).db;
  });
  it('alters: size, rename of the field, no index, an index again, rename of the table, Long Text', async () => {
    await fill(60, 15);
    compare('T', 'Nom');
    await alter('T', (d) => { d.fields.find((x) => x.name === 'Nom')!.props.size = 40; });
    compare('T', 'Nom');
    await session.saveTable({ originalName: 'T', design: (() => { const d = design('T'); d.fields.find((x) => x.name === 'Nom')!.name = 'Nom2'; return d; })(), mapping: [{ name: 'N', sourceName: 'N' }, { name: 'Nom2', sourceName: 'Nom' }, { name: 'Autre', sourceName: 'Autre' }], allowDataLoss: true });
    compare('T', 'Nom2');
    await alter('T', (d) => { d.fields.find((x) => x.name === 'Nom2')!.props.indexed = 'no'; });
    compare('T', 'Nom2', false);
    await alter('T', (d) => { d.fields.find((x) => x.name === 'Nom2')!.props.indexed = 'yesDuplicates'; });
    compare('T', 'Nom2');
    await alter('T', (d) => { d.name = 'T3'; });
    expect(db.prepare("SELECT count(*) AS c FROM bc_sortkeys WHERE tbl = 'T'").get()).toEqual({ c: 0 });
    compare('T3', 'Nom2');
    await session.insert('T3', { Nom2: 'late' }, true);
    good('T3', 'Nom2'); compare('T3', 'Nom2');
    await alter('T3', (d) => { d.fields.find((x) => x.name === 'Nom2')!.props = f('Nom2', 'longText').props; });
    compare('T3', 'Nom2', false);
    expect(db.prepare("SELECT count(*) AS c FROM bc_sortkeys WHERE tbl = 'T3' AND fld = 'Nom2'").get()).toEqual({ c: 0 });
  });
  it('a new sort order and a Compact: the keys are made again in the new order', async () => {
    await fill(120, 16);
    compare('T', 'Nom');
    session.setSortOrder('czech');
    await session.compact();
    db = (session as unknown as { db: DatabaseSync }).db;
    good(); compare('T', 'Nom');
  });
  it('relations that cascade: an update and a delete of the parent key reach the child\'s keys', async () => {
    await session.saveTable({ originalName: null, design: t('P', [f('Code', 'shortText', { indexed: 'yesNoDuplicates', primaryKey: true }), f('Name', 'shortText')]), mapping: [], allowDataLoss: false });
    await session.saveTable({ originalName: null, design: t('C', [f('Id', 'autoNumber'), f('Ref', 'shortText', { indexed: 'yesDuplicates' })]), mapping: [], allowDataLoss: false });
    const codes = ['abc', 'zed', 'Q', 'x y', 'é'];
    for (const c of codes) await session.insert('P', { Code: c, Name: 'n' }, true);
    session.saveRelation({ name: 'PC', parentTable: 'P', parentFields: ['Code'], childTable: 'C', childFields: ['Ref'], enforce: true, cascadeUpdate: true, cascadeDelete: true, joinType: 1 } as never, null, true);
    for (let i = 0; i < 60; i++) await session.insert('C', { Ref: i % 7 === 0 ? null : codes[i % 5] }, true);
    compare('C', 'Ref');
    const prow = (c: string) => Number((db.prepare('SELECT rowid AS r FROM P WHERE Code = ?').get(c) as { r: number }).r);
    await session.update('P', prow('abc'), { Code: 'ABCD' }); good('C', 'Ref'); compare('C', 'Ref');
    await session.update('P', prow('zed'), { Code: 'a' }); good('C', 'Ref'); compare('C', 'Ref');
    await session.delete('P', [prow('Q')]); good('C', 'Ref'); compare('C', 'Ref');
    await session.delete('P', [prow('a')]); good('C', 'Ref'); compare('C', 'Ref');
  });
  it('SET NULL and SET DEFAULT children: their keys are made again before they are served', async () => {
    for (const action of ['SET NULL', 'SET DEFAULT']) {
      await session.saveTable({ originalName: null, design: t(`P${action[4]}`, [f('Code', 'shortText', { indexed: 'yesNoDuplicates', primaryKey: true })]), mapping: [], allowDataLoss: false });
      const P = `P${action[4]}`, C = `C${action[4]}`;
      await session.saveTable({ originalName: null, design: t(C, [f('Id', 'autoNumber'), f('Ref', 'shortText', { indexed: 'yesDuplicates' })]), mapping: [], allowDataLoss: false });
      for (const c of ['abc', 'zed', 'Q']) await session.insert(P, { Code: c }, true);
      session.saveRelation({ name: `R${C}`, parentTable: P, parentFields: ['Code'], childTable: C, childFields: ['Ref'], enforce: true, cascadeUpdate: false, cascadeDelete: true, joinType: 1 } as never, null, true);
      for (let i = 0; i < 40; i++) await session.insert(C, { Ref: ['abc', 'zed', 'Q', null][i % 4] }, true);
      // the action another tool wrote into the schema of the child
      const sql = (db.prepare('SELECT sql FROM sqlite_master WHERE name = ?').get(C) as { sql: string }).sql;
      const next = sql.replace('ON DELETE CASCADE', `ON DELETE ${action}`).replace('"Ref" TEXT', action === 'SET DEFAULT' ? '"Ref" TEXT DEFAULT \'zed\'' : '"Ref" TEXT');
      expect(next).not.toBe(sql);
      session.close();
      const raw = new DatabaseSync(file); // another tool rebuilds the child with the other action (rowids and index kept)
      const idx = (raw.prepare("SELECT sql FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND sql IS NOT NULL").all(C) as { sql: string }[]).map((x) => x.sql);
      raw.exec(`PRAGMA foreign_keys = OFF; BEGIN; ALTER TABLE "${C}" RENAME TO "${C}_old"; ${next}; INSERT INTO "${C}" (rowid, Id, Ref) SELECT rowid, Id, Ref FROM "${C}_old"; DROP TABLE "${C}_old"; ${idx.join('; ')}; COMMIT`);
      raw.close(); session = Session.open(file, { appVersion: '0.0.0', region: 'en-US', probe, sessionId: 'a' } as never); db = (session as unknown as { db: DatabaseSync }).db;
      compare(C, 'Ref', null); // another program wrote: served or not, the same rows
      await session.delete(P, [Number((db.prepare(`SELECT rowid AS r FROM ${P} WHERE Code = 'abc'`).get() as { r: number }).r)]);
      compare(C, 'Ref', false);
      await session.insert(C, { Ref: 'zed' }, true); // a write makes them again
      compare(C, 'Ref');
    }
  });
  it('a text import (the fast lane) leaves every row its keys', async () => {
    const p = path.join(dir, 'in.csv');
    const r = rng(5);
    fs.writeFileSync(p, 'Nom;Autre\n' + Array.from({ length: 3000 }, (_, i) => `${word(r) ?? ''};o${i}`).join('\n') + '\n');
    const spec = previewText(p, null, info, 'F').spec;
    const texts = { fieldPrefix: 'F', idName: 'N', errorSuffix: '_Err', errorFields: { error: 'E', field: 'F', line: 'L' }, messages: en.fieldError, log: en.importText.log };
    await session.insert('T', { Nom: 'before' }, true);
    const res = await session.importRun(p, { spec, target: { kind: 'append', table: 'T', mapping: ['Nom', 'Autre'] } }, texts as never);
    expect(res).toMatchObject({ errors: 0 });
    good(); compare('T', 'Nom');
  });
});
