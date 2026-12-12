// The last pages of a long result are read from its end (source.ts, `reverse`): the rows and their order are those of the plain LIMIT / OFFSET statement, ties included,
// for a query with no sort, a sort of its own, a datasheet sort, over a table with an AutoNumber or a Long Integer key, with and without an index.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { RiskProbe } from '../db/location-risk';
import { Session } from '../session';
import { localeInfo } from '../../shared/locale-format';
import type { SourcePageRequest } from '../../shared/record-source';
import { pageQuerySource, type QueryRef } from './source';
import { createTable } from '../db/schema';
import { f, t } from '../../shared/test-fixtures';

const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:/Users/x', windowsDriveType: () => 3 };
let dir: string, session: Session, db: DatabaseSync, seq = 0;
const ctx = { info: localeInfo('fr-FR'), writeSeq: () => seq };
const N = 4321;
const PLAIN = 'Now() Is Not Null';   // volatile: the plain LIMIT / OFFSET path answers (the oracle)
const sqlRef = (sql: string): QueryRef => ({ kind: 'sql', sql });

describe.each(['TA', 'TL', 'TX'])('table %s', (table) => {
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bclast-'));
    session = Session.create(path.join(dir, 'test.basecraft'), { appVersion: '0.0.0', region: 'fr-FR', probe, sessionId: 'a' });
    db = (session as unknown as { db: DatabaseSync }).db;
    createTable(db, t('TA', [f('Id', 'autoNumber'), f('Mot', 'shortText'), f('G', 'number', { numberSize: 'longInteger' })]));
    createTable(db, t('TL', [f('Id', 'number', { numberSize: 'longInteger', primaryKey: true }), f('Mot', 'shortText', { indexed: 'yesDuplicates' }), f('G', 'number', { numberSize: 'longInteger' })]));
    createTable(db, t('TX', [f('Id', 'autoNumber'), f('Mot', 'shortText', { indexed: 'yesDuplicates' }), f('G', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' })]));
    for (const name of ['TA', 'TL', 'TX']) {
      const ins = db.prepare(name === 'TL' ? `INSERT INTO ${name}(Id, Mot, G) VALUES (?, ?, ?)` : `INSERT INTO ${name}(Mot, G) VALUES (?, ?)`);
      db.exec('BEGIN');
      for (let i = 0; i < N; i++) {
        const vals = [['m', 'M', 'é', 'e'][i % 4] + (i % 13), i % 11 === 0 ? null : i % 7];   // few values, most rows tied (m1 and M1 are one key), Nulls
        if (name === 'TL') ins.run(i * 3 + 1, ...(vals as [string, number | null])); else ins.run(...(vals as [string, number | null]));
      }
      db.exec('COMMIT');
    }
    db.exec(`DELETE FROM ${table} WHERE Id % 17 = 0`);   // holes in the rowids
    seq = 1;
  });
  afterEach(() => { session.close(); fs.rmSync(dir, { recursive: true, force: true }); });

  const cases: [string, Partial<SourcePageRequest>][] = [
    [`SELECT Id, Mot, G FROM ${table}`, {}],
    [`SELECT * FROM ${table}`, {}],
    [`SELECT * FROM ${table} ORDER BY G`, {}],
    [`SELECT * FROM ${table} ORDER BY Mot DESC, G`, {}],
    [`SELECT Id, Mot FROM ${table} ORDER BY Mot`, {}],
    [`SELECT Id, Mot, G FROM ${table}`, { sort: [{ field: 'G', dir: 'asc' }] }],
    [`SELECT Id, Mot, G FROM ${table}`, { sort: [{ field: 'Mot', dir: 'desc' }, { field: 'G', dir: 'asc' }] }],
    [`SELECT Id, Mot, G FROM ${table} ORDER BY Mot`, { sort: [{ field: 'G', dir: 'desc' }] }],
    [`SELECT Id, Mot, G FROM ${table} WHERE G > 2`, {}],
    [`SELECT Id, Mot, G FROM ${table} WHERE G > 2`, { sort: [{ field: 'Mot', dir: 'asc' }] }],
  ];
  for (const [sql, extra] of cases) {
    it(`${sql} ${JSON.stringify(extra)}`, () => {
      const ref = sqlRef(sql);
      const all = pageQuerySource(db, ref, { offset: 0, limit: 100000, count: false, ...extra, where: PLAIN }, ctx).rows;   // the oracle: the plain statement, every row
      const total = pageQuerySource(db, ref, { offset: 0, limit: 0, ...extra }, ctx).total;
      expect(total).toBe(all.length);
      const sqls: string[] = [];
      const spy = db.prepare.bind(db);
      (db as { prepare: unknown }).prepare = (s: string) => { sqls.push(s); return spy(s); };
      try {
        for (const offset of [total - 100, total - 1, total - 37, Math.floor(total * 0.7), total - 250, total]) {
          for (const limit of [100, 7, 1000]) {
            if (offset < 0) continue;
            const got = pageQuerySource(db, ref, { offset, limit, count: false, ...extra }, ctx);
            expect(got.rows, `offset ${offset} limit ${limit}`).toEqual(all.slice(offset, offset + limit));
            expect(got.total).toBe(total);
          }
        }
      } finally { delete (db as { prepare?: unknown }).prepare; }
      const rev = sqls.filter((s) => /rowid DESC|"bcx_pos" DESC/.test(s)).length;
      if ((!/WHERE/.test(sql) || extra.sort) && !(table !== 'TA' && sql.includes('Id, Mot FROM'))) expect(rev, 'the last pages were read from the end').toBeGreaterThan(0);
    });
  }
});
