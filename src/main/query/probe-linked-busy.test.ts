// The probe on a linked file never waits: a file another workstation holds locked answers « unknown » at once (the plain form), and the connection keeps its own wait afterwards.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { probeOf } from './source';

let dir: string, file: string, mine: DatabaseSync, other: DatabaseSync;
beforeAll(() => {
  dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'bcprobebusy-')));
  file = path.join(dir, 'back.sqlite');
  const seed = new DatabaseSync(file);
  seed.exec('CREATE TABLE T (id INTEGER PRIMARY KEY, w TEXT); CREATE INDEX ix_w ON T (w); INSERT INTO T (w) VALUES (\'a\'), (\'b\'), (\'a\')');
  seed.close();
  mine = new DatabaseSync(file, { timeout: 5000 });
  other = new DatabaseSync(file);
});
afterAll(() => { mine.close(); other.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const select = { sql: 'SELECT 1 FROM "T" AS "a0" WHERE "a0"."w" = ?', params: ['a'] };
const wait = (): number => Number((mine.prepare('PRAGMA busy_timeout').get() as { timeout: number }).timeout);

describe('probeOf on a linked file', () => {
  it('counts through the index of a free file, and keeps the connection wait', () => {
    expect(probeOf(mine)(select, 100)).toBe(2);
    expect(wait()).toBe(5000);
  });
  it('a file another process holds locked: unknown at once, the wait is kept', () => {
    other.exec('BEGIN EXCLUSIVE');
    try {
      const t0 = Date.now();
      expect(probeOf(mine)(select, 100)).toBeUndefined();
      expect(Date.now() - t0).toBeLessThan(1000);
      expect(wait()).toBe(5000);
    } finally { other.exec('ROLLBACK'); }
    expect(probeOf(mine)(select, 100)).toBe(2);
  });
});
