import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { shiftSampleDates } from './sample-shift';

function base(built: string | null) {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE bc_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE bc_fields (table_name TEXT, field_name TEXT, position INTEGER, props TEXT);
    CREATE TABLE bc_links (name TEXT PRIMARY KEY, source_id TEXT, remote_name TEXT, props TEXT);
    CREATE TABLE T (d TEXT, t TEXT, n INTEGER, s TEXT); CREATE TABLE L (d TEXT);
    INSERT INTO T VALUES ('2026-01-31 00:00:00', '2026-01-31 14:30:00', 2026, '2026-01-31'), (NULL, NULL, NULL, NULL), ('2026-02-05', NULL, 1, 'x');
    INSERT INTO L VALUES ('2026-01-31 00:00:00');
    INSERT INTO bc_links VALUES ('L', 's', 'L', '{}');`);
  const f = db.prepare('INSERT INTO bc_fields VALUES (?, ?, 0, ?)');
  for (const [t, n, ty] of [['T', 'd', 'dateTime'], ['T', 't', 'dateTime'], ['T', 'n', 'number'], ['T', 's', 'shortText'], ['L', 'd', 'dateTime']]) f.run(t!, n!, JSON.stringify({ type: ty }));
  if (built) db.prepare("INSERT INTO bc_meta VALUES ('sample_built_day', ?)").run(built);
  return db;
}
const rows = (db: DatabaseSync) => db.prepare('SELECT * FROM T ORDER BY rowid').all();

describe('shiftSampleDates', () => {
  it('moves date/time fields of own tables only, keeps the time, skips NULL, text, numbers and linked tables, removes the key', () => {
    const db = base('2026-01-01');
    expect(shiftSampleDates(db, '2026-02-01')).toBe(31);
    expect(rows(db)).toEqual([
      { d: '2026-03-03 00:00:00', t: '2026-03-03 14:30:00', n: 2026, s: '2026-01-31' },
      { d: null, t: null, n: null, s: null },
      { d: '2026-03-08', t: null, n: 1, s: 'x' }]);
    expect(db.prepare('SELECT d FROM L').get()).toEqual({ d: '2026-01-31 00:00:00' });
    expect(db.prepare('SELECT count(*) AS c FROM bc_meta').get()).toEqual({ c: 0 });
  });
  it('moves back when the build day is in the future', () => {
    const db = base('2026-02-01');
    shiftSampleDates(db, '2026-01-31');
    expect((rows(db)[0] as { d: string }).d).toBe('2026-01-30 00:00:00');
  });
  it('delta 0 changes nothing but still removes the key; no key is a no-op', () => {
    const db = base('2026-02-01'), before = rows(db);
    expect(shiftSampleDates(db, '2026-02-01')).toBe(0);
    expect(rows(db)).toEqual(before);
    expect(db.prepare('SELECT count(*) AS c FROM bc_meta').get()).toEqual({ c: 0 });
    expect(shiftSampleDates(base(null), '2030-01-01')).toBe(0);
  });
});
