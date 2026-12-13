// A sorted export never holds the base's lock for a whole sort: a colleague's save waits for the statement that is running (journal mode: a reader keeps the shared lock until its
// statement ends), and past busy_timeout (5 s) it fails as busy. Measured at 1,000,000 records of 100 columns: one statement of 66 s. The sort is made in chunks, in temporary storage.
import { afterEach, beforeEach, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { RiskProbe } from '../db/location-risk';
import { createTable, tableDesign } from '../db/schema';
import { sortedRowIds, readRows } from '../db/rows';
import { Session } from '../session';
import { f, t } from '../../shared/test-fixtures';
import { EXPORT_PAGE } from './export-text';

const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:/Users/x', windowsDriveType: () => 3 };
const spec = { delimiter: ';', qualifier: '"', hasHeader: false, encoding: 'utf8' } as never;
const ROWS = EXPORT_PAGE * 2 + 3000; // three pages
let dir: string, file: string, session: Session, db: DatabaseSync;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcsortlock-'));
  file = path.join(dir, 't.basecraft');
  session = Session.create(file, { appVersion: '0.0.0', region: 'fr-FR', probe, sessionId: 'a' });
  db = (session as unknown as { db: DatabaseSync }).db;
  createTable(db, t('T', [f('G', 'shortText'), f('N', 'number')]));
  const ins = db.prepare('INSERT INTO "T" ("G", "N") VALUES (?, ?)');
  db.exec('BEGIN');
  for (let i = 1; i <= ROWS; i++) ins.run(i % 9 === 0 ? null : `g${(i * 7) % 31}`, i); // many ties, some Null
  db.exec('COMMIT');
});
afterEach(() => { session.close(); fs.rmSync(dir, { recursive: true, force: true }); });

it('the ids are in the datasheet order (ties, Null, descending, filter) and no statement of the base sorts the table', () => {
  const d = tableDesign(db, 'T');
  for (const sorts of [[{ field: 'G', dir: 'asc' }], [{ field: 'G', dir: 'desc' }, { field: 'N', dir: 'asc' }]] as const) {
    const want = readRows(db, d, { offset: 0, limit: ROWS }, 'fr-FR', sorts).rows.map((r) => r.rowid);
    expect(Array.from(sortedRowIds(db, d, {}, 'fr-FR', sorts)!)).toEqual(want);
  }
  const filter = [{ field: 'N', criteria: '>100' }];
  const want = readRows(db, d, { offset: 0, limit: ROWS, filter }, 'fr-FR', [{ field: 'G', dir: 'asc' }]).rows.map((r) => r.rowid);
  expect(Array.from(sortedRowIds(db, d, { filter }, 'fr-FR', [{ field: 'G', dir: 'asc' }])!)).toEqual(want);
});

it('a sorted table export, a colleague committing between its pages: sorted once in chunks, never by a statement that sorts the whole table', async () => {
  const sorting: string[] = [];
  const spy = db as unknown as { prepare: (sql: string) => unknown };
  const prepare = spy.prepare;
  spy.prepare = function (this: DatabaseSync, sql: string) { if (/^\s*SELECT rowid FROM "T"[^]*ORDER BY/.test(sql)) sorting.push(sql); return prepare.call(this, sql); };
  const other = new DatabaseSync(file);
  try {
    const src = { ref: { kind: 'table', name: 'T' }, sort: [{ field: 'G', dir: 'asc' }] } as never;
    expect(await session.exportRowCount(src)).toBe(ROWS);   // the count asked before an export sorts nothing
    const out = path.join(dir, 'o.csv');
    const r = await session.exportText(src, spec, out, { yes: 'Oui', no: 'Non' },
      async () => { other.prepare('UPDATE "T" SET "N" = "N" + 1 WHERE rowid = 1').run(); });   // each commit moves the write sequence: the old pager sorted the table again for every page
    expect(r).toMatchObject({ ok: true, rows: ROWS, warnings: { changed: true } });
    const gs = fs.readFileSync(out, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => l.split(';')[0]!.replace(/["\uFEFF]/g, ''));
    expect(gs).toHaveLength(ROWS);
    const nonNull = gs.filter((g) => g !== '');
    expect(nonNull.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))).toEqual(nonNull); // sorted (ASCII keys)
    expect(sorting).toEqual([]);
  } finally { spy.prepare = prepare; other.close(); }
});
