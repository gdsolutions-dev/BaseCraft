// The battery's history: a run is compared with the median of the earlier ones, and its base is one BaseCraft reads.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { openBaseFile } from '../../../src/main/db/file-format';
import { pageQuerySource } from '../../../src/main/query/source';
import { localeInfo } from '../../../src/shared/locale-format';
import { compare, type Measure, readReference, record, type Run } from './history';

let dir: string, file: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'bc-history-')); file = join(dir, 'h.basecraft'); });
afterEach(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));

const run: Run = { version: '0.9.7', commit: 'abc', pc: 'here', mode: 'local', data: 'd1' };
const m = (scenario: string, ms: number | null): Measure => ({ scenario, family: 'f', origin: 'o', measure: 'first', ms });
const keep = (ms: Record<string, number | null>, r = run) => { const c = compare(Object.entries(ms).map(([k, v]) => m(k, v)), readReference(file, r)); record(file, r, c); return c; };
const slow = (c: ReturnType<typeof keep>) => c.filter((x) => x.slower).map((x) => x.scenario);

test('the first run has nothing to compare with; then only what is past both the ratio and the difference is slower', () => {
  expect(slow(keep({ big: 100, small: 2, failed: 50 }))).toEqual([]);
  expect(slow(keep({ big: 140, small: 9, failed: 50 }))).toEqual([]); // 1.4 times; 7 ms
  expect(slow(keep({ big: 200, small: 2, failed: null, added: 900 }))).toEqual(['big', 'failed']); // a scenario that stops working is one too, a new one is not
});
test('one odd run does not move the reference; another PC, mode or data has its own', () => {
  for (const big of [100, 100, 900, 100]) keep({ big });
  expect(readReference(file, run).get('big|first')).toBe(100);
  for (const other of [{ pc: 'there' }, { mode: 'split' }, { data: 'd2' }]) expect(readReference(file, { ...run, ...other }).size).toBe(0);
});
test('its saved queries run in BaseCraft', () => {
  keep({ big: 100 }); keep({ big: 300 }, { ...run, commit: 'def' });
  const { db } = openBaseFile(file, 'readOnly', '0.9.7');
  try {
    const page = (name: string) => pageQuerySource(db, { kind: 'query', name }, { offset: 0, limit: 10 }, { info: localeInfo('en-US'), writeSeq: () => 0 });
    expect(page('1 Slower in the last run').rows.map((r) => r.slice(0, 5))).toEqual([['big', 'first', 100, 300, 3]]);
    expect(page('2 Last run, slowest first').total).toBe(1);
    const x = page('3 Every scenario over the runs');
    expect(x.columns).toEqual(['Scenario', '0001 abc', '0002 def']);
    expect(x.rows).toEqual([['big', 100, 300]]);
    expect(page('4 Total by run').rows.map((r) => r.slice(-2))).toEqual([[100, 0], [300, 1]]);
  } finally { db.close(); }
});
