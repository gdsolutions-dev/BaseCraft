// Min / Max of a Date/Time column stay bc_agg_* (no native min/max: SQLite's bare-column rule would change which row represents a group, and a guard would scan the whole table
// whatever the WHERE): the statement is the one of fastPath false, the group's representative and the rows are the same.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createBaseFile, openBaseFile } from '../db/file-format';
import { createTable, isTableName, tableDesign } from '../db/schema';
import { bindQuery, type QueryCatalog } from '../../shared/query/bind';
import { parseSql } from '../../shared/query/sql-parser';
import { f, t } from '../../shared/test-fixtures';
import { authorizedPrepare } from './authorizer';
import { compileSelect } from './compile';
import type { SortOrderId } from '../../shared/sort-orders';

const ROWS: [string, string | null, number][] = [['http://a.b/x', '2025-03-05 10:20:30', 1], ['HTTP://A.B/X', '2024-01-01 00:00:00', 2], ['Http://a.b/x', '2026-12-12 12:00:00', 3], ['zz', null, 4], ['zz', '2023-02-29 10:00:00', 5], ['y', '1850-06-01 12:00:00', 6], ['y', '1899-12-29 18:00:00', 7]];

describe.each<SortOrderId>(['general', 'turkish'])('order %s', (order) => {
  let dir: string;
  let db: DatabaseSync;
  const catalog: QueryCatalog = { table: (n) => (isTableName(db, n) ? tableDesign(db, n) : null), query: () => null };
  const run = (sql: string, fastPath: boolean): { rows: string[]; sql: string } => {
    const c = compileSelect(bindQuery(parseSql(sql), catalog), {}, { locale: 'fr-FR', fastPath });
    const stmt = authorizedPrepare(db, c.sql);
    stmt.setReturnArrays(true);
    return { sql: c.sql, rows: (stmt.all(...c.params) as unknown as unknown[][]).map((r) => r.map((v) => String(v)).join('|')) };
  };
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcdm-'));
    const p = path.join(dir, 'test.basecraft');
    createBaseFile(p, '0.0.0', order);
    db = openBaseFile(p, 'write', '0.0.0').db;
    createTable(db, t('D', [f('ID', 'autoNumber'), f('Tx', 'shortText'), f('Dt', 'dateTime')]));
    db.exec('PRAGMA ignore_check_constraints=ON');
    for (const [tx, dt] of ROWS) db.prepare('INSERT INTO "D" ("Tx", "Dt") VALUES (?, ?)').run(tx, dt);
  });
  afterAll(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  for (const sql of [
    'SELECT Tx, Max(Dt) AS M FROM D GROUP BY Tx',
    'SELECT Tx, Min(Dt) AS A, Max(Dt) AS B FROM D GROUP BY Tx ORDER BY Tx',
    'SELECT Dt, Count(*) AS N, Max(Dt) AS M FROM D GROUP BY Dt',
    'SELECT * FROM (SELECT Tx, Max(Dt) AS M FROM D GROUP BY Tx) ORDER BY M',
    'SELECT Max(Dt) AS M, Min(Dt) AS A FROM D WHERE ID < 4',
  ]) {
    it(sql, () => {
      const fast = run(sql, true), slow = run(sql, false);
      expect(fast.rows).toEqual(slow.rows);
      expect(fast.sql).toMatch(/bc_agg_M/);
      expect(fast.sql).not.toMatch(/datetime\(|\bmax\(|\bmin\(/);
    });
  }
  it('the group of three spellings shows the first one', () => {
    expect(run('SELECT Tx, Max(Dt) AS M FROM D WHERE ID < 4 GROUP BY Tx', true).rows[0]!.startsWith('http://a.b/x|')).toBe(true);
  });
});
