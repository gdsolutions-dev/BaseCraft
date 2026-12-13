// A FROM that nests joins to the right (A JOIN (B JOIN (C JOIN D ...))) with four tables or more reads, counts and stays updatable.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { RiskProbe } from '../db/location-risk';
import { createTable } from '../db/schema';
import { saveRelation } from '../db/relations';
import { Session } from '../session';
import { localeInfo } from '../../shared/locale-format';
import { f, t } from '../../shared/test-fixtures';
import { pageQuerySource } from './source';
import { saveSourceRow } from './join-write';
import { resolve } from './source';

const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:/x', windowsDriveType: () => 3 };
const info = localeInfo('en-US');
const ctx = { info, writeSeq: () => 0 };
const int = { numberSize: 'longInteger' as const };
let dir: string, session: Session, db: DatabaseSync;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcnr-'));
  session = Session.create(path.join(dir, 'test.basecraft'), { appVersion: '0.0.0', region: 'en-US', probe, sessionId: 'a' });
  db = (session as unknown as { db: DatabaseSync }).db;
  const names = ['A', 'B', 'C', 'D', 'E'];
  names.forEach((n, i) => createTable(db, t(n, [f('id', 'number', { ...int, primaryKey: true }), ...(i ? [f('p', 'number', int)] : []), f('v', 'shortText')])));
  // unmatched rows on purpose: A4 has no B, B3 no C, C2 no D, D1 the only one with an E
  const ps: Record<string, number[]> = { A: [], B: [1, 2, 3], C: [1, 2], D: [1], E: [1] };
  names.forEach((n, i) => (i && !ps[n]!.length) || db.exec(`INSERT INTO ${n} VALUES ${(i ? ps[n]! : [1, 2, 3, 4]).map((k, j) => `(${j + 1}, ${i ? `${k}, ` : ''}'${n}${j + 1}')`).join(', ')}`));
  names.slice(1).forEach((n, i) => {
    const r = saveRelation(db, { name: '', parentTable: names[i]!, parentFields: ['id'], childTable: n, childFields: ['p'], enforce: true, cascadeUpdate: false, cascadeDelete: false, joinType: 1 }, null, info);
    if (!r.ok) throw new Error(r.reason);
  });
});
afterEach(() => { session.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const COLS = 'A.v AS av, B.v AS bv, C.v AS cv, D.v AS dv';
const shapes: Record<string, string> = {
  'right-nested 4': `SELECT ${COLS} FROM A INNER JOIN (B INNER JOIN (C INNER JOIN D ON C.id = D.p) ON B.id = C.p) ON A.id = B.p`,
  'right-nested 4 left': `SELECT ${COLS} FROM A LEFT JOIN (B LEFT JOIN (C LEFT JOIN D ON C.id = D.p) ON B.id = C.p) ON A.id = B.p`,
  'left over inner 4': `SELECT ${COLS} FROM A LEFT JOIN (B INNER JOIN (C INNER JOIN D ON C.id = D.p) ON B.id = C.p) ON A.id = B.p`,
  'left-nested 4': `SELECT ${COLS} FROM ((A INNER JOIN B ON A.id = B.p) INNER JOIN C ON B.id = C.p) INNER JOIN D ON C.id = D.p`,
  'mixed 4': `SELECT ${COLS} FROM (A INNER JOIN B ON A.id = B.p) INNER JOIN (C INNER JOIN D ON C.id = D.p) ON B.id = C.p`,
  'right-nested 5': `SELECT ${COLS}, E.v AS ev FROM A INNER JOIN (B INNER JOIN (C INNER JOIN (D INNER JOIN E ON D.id = E.p) ON C.id = D.p) ON B.id = C.p) ON A.id = B.p`,
};
const J = (a: string, b: string, c: string, d: string) => `SELECT ${COLS} FROM A ${a} JOIN (B ${b} JOIN (C ${c} JOIN D ON C.id = D.p) ON B.id = C.p) ON A.id = B.p`;
const ref = (sql: string) => (db.prepare(sql).all() as Record<string, unknown>[]).map((r) => Object.values(r).join('|')).sort();   // plain SQLite reads the nested form correctly: the oracle
const shapes2: Record<string, string> = {
  'inner over left': J('INNER', 'LEFT', 'LEFT', ''),
  'inner over left, p1 on D': `${J('INNER', 'LEFT', 'LEFT', '')} AND D.id Is Null`.replace(') ON A.id = B.p AND', ') ON A.id = B.p AND'),
  'left over left, null-rejecting p2': J('LEFT', 'LEFT', 'LEFT', ''),
  'left over left, p2 not on B (C.p = 1)': J('LEFT', 'LEFT', 'LEFT', '').replace('ON B.id = C.p', 'ON C.p = 1'),
  'left over left, p2 Is Null': J('LEFT', 'LEFT', 'LEFT', '').replace('ON B.id = C.p', 'ON C.p Is Null'),
  'left over left, p2 with Or': J('LEFT', 'LEFT', 'LEFT', '').replace('ON B.id = C.p', 'ON B.id = C.p OR C.p Is Null'),
  'left over left, p2 with Nz': J('LEFT', 'LEFT', 'LEFT', '').replace('ON B.id = C.p', 'ON Nz(B.id, 0) = C.p'),
  'right join in the group': J('LEFT', 'RIGHT', 'INNER', ''),
  'left over inner': J('LEFT', 'INNER', 'INNER', ''),
  'left over left with a subquery in p1': `${J('LEFT', 'LEFT', 'LEFT', '')} AND A.id In (SELECT id FROM E)`,
};
it('a nesting that cannot be rewritten opens read only, not with no such column: rowid', () => {
  expect(resolve(db, { kind: 'sql', sql: shapes2['right join in the group']! }).updatable).toBe(false);
  expect(resolve(db, { kind: 'sql', sql: shapes2['inner over left']! }).updatable).toBe(true);
});

describe('unmatched rows: the rows are those of the nested form read by plain SQLite', () => {
  for (const [name, sql] of Object.entries(shapes2)) {
    it(name, () => {
      const rows = pageQuerySource(db, { kind: 'sql', sql }, { offset: 0, limit: 50 }, ctx).rows;
      expect(rows.map((r) => r.join('|')).sort()).toEqual(ref(sql.replace(/Nz\(B\.id, 0\)/, 'ifnull(B.id, 0)')));
    });
  }
});
describe('joins nested to the right', () => {
  for (const [name, sql] of Object.entries(shapes)) {
    it(`${name}: reads, counts and edits`, async () => {
      const p = pageQuerySource(db, { kind: 'sql', sql }, { offset: 0, limit: 10 }, ctx);
      const want = ref(sql);
      expect(p.total).toBe(want.length);
      expect(p.rows.map((r) => r.join('|')).sort()).toEqual(want);
      const r = await saveSourceRow(db, resolve(db, { kind: 'sql', sql }), { rowid: p.rowids[p.rows.findIndex((r) => r[0] === 'A1')] as number, values: { av: 'edited' } }, info);
      expect(JSON.stringify(r)).toContain('"ok":true');
      expect(db.prepare('SELECT v FROM A WHERE id = 1').get()).toEqual({ v: 'edited' });
    });
  }
});
