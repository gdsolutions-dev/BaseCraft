// A query over a Hyperlink field sorts and filters on the display text, as the table does.
import { afterEach, beforeEach, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { RiskProbe } from '../db/location-risk';
import { Session } from '../session';
import { localeInfo } from '../../shared/locale-format';
import { pageQuerySource } from './source';
import { createTable } from '../db/schema';
import { f, t } from '../../shared/test-fixtures';

const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:/Users/x', windowsDriveType: () => 3 };
let dir: string;
let session: Session;
let db: DatabaseSync;
const ctx = { info: localeInfo('en-US'), writeSeq: () => 0 };
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bchl-'));
  session = Session.create(path.join(dir, 't.basecraft'), { appVersion: '0.0.0', region: 'en-US', probe, sessionId: 'a' });
  db = (session as unknown as { db: DatabaseSync }).db;
  createTable(db, t('Sites', [f('ID', 'autoNumber'), f('Site', 'hyperlink')]));
  for (const v of ['Ab#https://q.org#', 'Ab C#https://a.org#', 'A#https://z.org#']) db.prepare('INSERT INTO "Sites" ("Site") VALUES (?)').run(v);
});
afterEach(() => { session.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const ref = { kind: 'sql', sql: 'SELECT ID, Site FROM Sites' } as const;
it('sorts on the display text (A, Ab, Ab C), not on the stored string', () => {
  const p = pageQuerySource(db, ref, { offset: 0, limit: 10, sort: [{ field: 'Site', dir: 'asc' }] }, ctx);
  expect(p.rows.map((r) => r[0])).toEqual([3, 1, 2]);
});
it('filters on the display text', () => {
  expect(pageQuerySource(db, ref, { offset: 0, limit: 10, filter: [{ field: 'Site', criteria: '"A"' }] }, ctx).rows.map((r) => r[0])).toEqual([3]);
  expect(pageQuerySource(db, ref, { offset: 0, limit: 10, filter: [{ field: 'Site', criteria: 'Like "*z.org*"' }] }, ctx).rows).toEqual([]);   // the address of Alpha is not what the cell shows
});
