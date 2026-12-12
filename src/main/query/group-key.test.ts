// GROUP BY / DISTINCT of a plain text or whole-number column take SQLite's own key (compile.ts `gkey`): the same rows, the same order, the same
// representative of each group as the bc_gkey(bc_val(..)) path of fastPath false, in every text order, whatever another tool wrote in the column.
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

const TEXTS: unknown[] = ['Paris', 'paris', 'PARIS  ', 'Paris ', null, '', ' ', 'I', 'i', 'İ', 'ı', 'ISTANBUL', 'istanbul', 'Straße', 'STRASSE', 'strasse', 'é', 'É', 'É', 'e', 'a\u0000b', 'a\u0000', 'A\u0000c', 'tab\there', 'TAB\tHERE', 'x\u007f', 'ﬁn', 'FIN', 'fin', 'x y', 'X Y', 'Zoé', 'zoé', 'ZOE', 5, 5.5, '5', new Uint8Array([0xc3]), new Uint8Array([97, 98]), 'ab'];
const NUMS: unknown[] = [1, 2, 2, 7, null, 7.5, 7, null, 3, 3, -4, 2147483647];

describe.each<SortOrderId>(['general', 'turkish', 'legacy'])('order %s', (order) => {
  let dir: string;
  let db: DatabaseSync;
  const catalog: QueryCatalog = { table: (n) => (isTableName(db, n) ? tableDesign(db, n) : null), query: () => null };
  const run = (sql: string, fastPath: boolean): { rows: string[]; sql: string } => {
    const c = compileSelect(bindQuery(parseSql(sql), catalog), {}, { locale: 'fr-FR', fastPath });
    const stmt = authorizedPrepare(db, c.sql);
    stmt.setReturnArrays(true);
    return { sql: c.sql, rows: (stmt.all(...c.params) as unknown as unknown[][]).map((r) => r.map((v) => (v instanceof Uint8Array ? `blob:${[...v].join(',')}` : typeof v === 'number' ? `n${v}` : String(v))).join('|')) };
  };
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcgk-'));
    const p = path.join(dir, 'test.basecraft');
    createBaseFile(p, '0.0.0', order);
    db = openBaseFile(p, 'write', '0.0.0').db;
    createTable(db, t('G', [f('ID', 'autoNumber'), f('Txt', 'shortText'), f('Memo', 'longText'), f('Num', 'number', { numberSize: 'longInteger' }), f('Aut', 'number')]));
    TEXTS.forEach((v, i) => db.prepare('INSERT INTO "G" ("Txt", "Memo", "Num") VALUES (?, ?, ?)').run(v as never, v as never, (NUMS[i % NUMS.length] ?? null) as never));
  });
  afterAll(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  for (const sql of [
    'SELECT Txt, Count(*) AS N, First(ID) AS F, Last(ID) AS L FROM G GROUP BY Txt',
    'SELECT Memo, Count(*) AS N, Last(ID) AS L FROM G GROUP BY Memo',
    'SELECT DISTINCT Txt FROM G',
    'SELECT DISTINCT Txt, Num FROM G',
    'SELECT Num, Count(*) AS N, First(Txt) AS F, Last(Txt) AS L FROM G GROUP BY Num',
    'SELECT Txt, Num, Count(*) AS N FROM G GROUP BY Txt, Num',
    'SELECT DISTINCT Num FROM G',
    'SELECT Txt, Count(*) AS N FROM G GROUP BY Txt HAVING Count(*) > 1',
    'SELECT Txt, Count(*) AS N FROM G GROUP BY Txt ORDER BY Txt',
  ]) {
    it(sql, () => {
      const fast = run(sql, true), slow = run(sql, false);
      expect(fast.rows.length).toBeGreaterThan(2);
      expect(fast.rows).toEqual(slow.rows);   // in order, not as sets
      expect(fast.sql).not.toBe(slow.sql);
    });
  }
});
