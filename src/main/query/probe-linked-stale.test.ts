// The keyed form on a linked BaseCraft file is chosen at each page and kept nowhere, and the keys kept under it move with the link's write sequence: a write by ANOTHER process to the
// linked file (a second workstation) or by this session shows in the next page and count, whichever form (keyed or plain) answered before.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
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
import type { QueryConn } from './source';

const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:/Users/x', windowsDriveType: () => 3 };
const KEYED = /\.rowid IN \(SELECT rowid FROM /;
let dir: string, session: Session, other: DatabaseSync;
const seen: string[] = [];

beforeAll(() => {
  dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bcprobestale-')));
  const back = path.join(dir, 'back.basecraft');
  createBaseFile(back, '0.0.0');
  const bd = openBaseFile(back, 'write', '0.0.0').db;
  createTable(bd, t('T', [f('id', 'autoNumber'), f('w', 'shortText', { size: 20, indexed: 'yesDuplicates' }), f('n', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' })]));
  const ins = bd.prepare('INSERT INTO "T" ("w", "n") VALUES (?, ?)');
  bd.exec('BEGIN'); for (let i = 0; i < 400; i++) ins.run(i % 50 === 0 ? 'hot' : `w${i}`, i % 40); bd.exec('COMMIT');
  bd.close();
  const fe = path.join(dir, 'front.basecraft');
  createBaseFile(fe, '0.0.0');
  const front = openBaseFile(fe, 'write', '0.0.0').db;
  addLinks(front, fe, 'basecraft', back, ['T']);
  front.close();
  session = Session.open(fe, { appVersion: '0.0.0', region: 'fr-FR', probe, lockDeps: { now: () => 0 }, sessionId: 'a' });
  const qc = (session as unknown as { qc(): QueryConn }).qc();
  for (const src of sourceRows(qc.front)) { const db = qc.dbOf(src.id, false), real = db.prepare.bind(db); vi.spyOn(db, 'prepare').mockImplementation(((sql: string) => { seen.push(String(sql)); return real(sql); }) as DatabaseSync['prepare']); }
  other = new DatabaseSync(back, { timeout: 5000 });   // another workstation
});
afterAll(async () => { vi.restoreAllMocks(); other.close(); await session.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const QUERIES = [
  'SELECT id, w FROM T WHERE w = "hot"',
  'SELECT id, w FROM T WHERE w = "hot" And Len(w) > 0',
  'SELECT id, w, n FROM T WHERE w = "hot" ORDER BY n DESC',
  'SELECT TOP 5 id, w FROM T WHERE n = 7 And w Like "h*"',
];
const answer = async (sql: string) => { seen.length = 0; const p = await session.pageSource({ kind: 'sql', sql }, { offset: 0, limit: 1000 }); const c = await session.pageSource({ kind: 'sql', sql }, { offset: 0, limit: 0 }); return { rows: p.rows.map((r) => String(r[0])), total: c.total, keyed: seen.some((s) => KEYED.test(s)) }; };

describe('a write to the linked file by another process', () => {
  it('shows in the next page and count', async () => {
    const before = await Promise.all(QUERIES.map(answer));
    expect(before.some((x) => x.keyed)).toBe(true);
    other.exec(`INSERT INTO "T" ("w", "n") VALUES ('hot', 7), ('hot', 3)`);
    const after = await Promise.all(QUERIES.map(answer));
    for (const [i, a] of after.entries()) {
      const want = a.total, b = before[i]!;
      expect(a.rows.length, QUERIES[i]).toBe(Math.min(want, QUERIES[i]!.includes('TOP') ? 5 : 1000));
      if (!QUERIES[i]!.includes('TOP')) expect(want, QUERIES[i]).toBe(b.total + 2);
      else expect(want).toBeGreaterThanOrEqual(b.total);
    }
    other.exec(`DELETE FROM "T" WHERE w = 'hot'`);
    const gone = await Promise.all(QUERIES.map(answer));
    expect(gone.map((x) => x.total)).toEqual([0, 0, 0, 0]);
    expect(gone.map((x) => x.rows.length)).toEqual([0, 0, 0, 0]);
  });
  it('this session\'s own write too', async () => {
    await answer(QUERIES[0]!);
    await session.insert('T', { w: 'hot', n: 1 });
    expect((await answer(QUERIES[0]!)).total).toBe(1);
    expect((await answer(QUERIES[1]!)).rows.length).toBe(1);
  });
});
