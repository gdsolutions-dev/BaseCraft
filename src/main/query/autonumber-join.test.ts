// Two AutoNumbers are compared by SQLite as the 64-bit integers they are: the join, the subquery and the update use the table's key (a nested scan of
// bc_* calls took more than a minute on 200,000 x 100,000 rows), and 2^53 and 2^53 + 1 are two numbers (the evaluator, which reads doubles, took them for one).
import { afterAll, beforeAll, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { createBaseFile, openBaseFile } from '../db/file-format';
import { createTable, isTableName, tableDesign } from '../db/schema';
import { bindQuery, type QueryCatalog } from '../../shared/query/bind';
import { parseSql } from '../../shared/query/sql-parser';
import { f, t } from '../../shared/test-fixtures';
import { authorizedPrepare } from './authorizer';
import { compileSelect } from './compile';

let dir: string;
let db: DatabaseSync;
const catalog: QueryCatalog = { table: (name) => (isTableName(db, name) ? tableDesign(db, name) : null), query: () => null };
const compiled = (sql: string, fastPath = true) => compileSelect(bindQuery(parseSql(sql), catalog), {}, { locale: 'fr-FR', fastPath });
const rows = (sql: string, fastPath = true): string[] => {
  const c = compiled(sql, fastPath), stmt = authorizedPrepare(db, c.sql);
  stmt.setReturnArrays(true);
  stmt.setReadBigInts(true);
  return (stmt.all(...c.params) as unknown as unknown[][]).map((r) => r.map(String).join('|')).sort();
};
const plan = (sql: string): string => { const c = compiled(sql); return (db.prepare(`EXPLAIN QUERY PLAN ${c.sql}`).all(...c.params) as { detail: string }[]).map((r) => r.detail).join(' ; '); };

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcauto-'));
  const p = path.join(dir, 'test.basecraft');
  createBaseFile(p, '0.0.0');
  db = openBaseFile(p, 'write', '0.0.0').db;
  for (const n of ['A', 'B', 'BigA', 'BigB']) createTable(db, t(n, [f('id', 'autoNumber'), f('v', 'number', { numberSize: 'longInteger' })]));
  db.exec('BEGIN');
  for (let i = -3; i <= 300; i++) { db.prepare('INSERT INTO "A" VALUES (?, ?)').run(i, i % 7); if (i % 3) db.prepare('INSERT INTO "B" VALUES (?, ?)').run(i + 50, i % 5); }
  const BIG = 2n ** 53n;
  for (const id of [1n, BIG, BIG + 1n]) db.prepare('INSERT INTO "BigA" VALUES (?, 0)').run(id);
  for (const id of [1n, BIG + 1n, BIG + 2n]) db.prepare('INSERT INTO "BigB" VALUES (?, 0)').run(id);
  db.exec('COMMIT');
});
afterAll(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

it.each([
  'SELECT A.id, B.id FROM A INNER JOIN B ON A.id = B.id',
  'SELECT A.id, B.v FROM A LEFT JOIN B ON A.id = B.id',
  'SELECT A.id FROM A LEFT JOIN B ON A.id = B.id WHERE B.id Is Null',
  'SELECT A.id, B.id FROM A, B WHERE A.id = B.id AND A.v > 2',
  'SELECT Count(*) AS n FROM A INNER JOIN B ON A.id = B.id',
  'SELECT A.id FROM A WHERE Exists (SELECT * FROM B WHERE B.id = A.id)',
  'SELECT A.id FROM A INNER JOIN (SELECT id FROM B) AS q ON A.id = q.id',
  'SELECT A.id, X.id FROM A INNER JOIN A AS X ON A.id = X.id',
])('the key is searched, the rows are those of the evaluator: %s', (sql) => {
  expect(plan(sql)).toMatch(/SEARCH \S+ USING INTEGER PRIMARY KEY/);
  expect(rows(sql).length).toBeGreaterThan(0);
  expect(rows(sql)).toEqual(rows(sql, false));
});

it.each([
  'SELECT A.id FROM A WHERE id In (SELECT id FROM B)',
  'SELECT A.id FROM A WHERE id Not In (SELECT id FROM B)',
  'SELECT A.id, B.id FROM A INNER JOIN B ON A.id < B.id',
  'SELECT A.id, B.id FROM A INNER JOIN B ON A.id <> B.id AND A.id > 290',
])('native, the rows are those of the evaluator: %s', (sql) => {
  expect(compiled(sql).sql).not.toContain('bc_cmp');
  expect(rows(sql).length).toBeGreaterThan(0);
  expect(rows(sql)).toEqual(rows(sql, false));
});

it('beyond 2^53 two different numbers are not joined', () => {
  // a row: its rowid, then the ids
  expect(rows('SELECT BigA.id, BigB.id FROM BigA INNER JOIN BigB ON BigA.id = BigB.id')).toEqual(['1|1|1', '9007199254740993|9007199254740993|9007199254740993']);
  expect(rows('SELECT BigA.id FROM BigA WHERE id In (SELECT id FROM BigB)')).toEqual(['1|1', '9007199254740993|9007199254740993']);
  expect(rows('SELECT BigA.id FROM BigA WHERE id Not In (SELECT id FROM BigB)')).toEqual(['9007199254740992|9007199254740992']);
});
