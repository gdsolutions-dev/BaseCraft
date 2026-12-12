import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { RowCap, capped, readAll, sizeOf } from './read-cap';
import { inHalves } from '../../web/transport';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defaultProps } from '../../shared/field-types';
import { createBaseFile, openBaseFile } from './file-format';
import { readRowsAmong } from './rows';
import { createTable, tableDesign } from './schema';

describe('the size of an answer, counted where the rows are read', () => {
  it('weighs strings, binary and nested values, and stops counting past the limit', () => {
    expect(sizeOf(['abc', new Uint8Array(10), { a: 'xy' }])).toBeGreaterThan(15);
    expect(sizeOf('x'.repeat(1000), 100)).toBeGreaterThan(100);
  });
  it('a page of tiny rows then rows of 40 KB is refused as soon as the cap is passed, a single row never is', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('CREATE TABLE T (id INTEGER PRIMARY KEY, txt TEXT)');
    const ins = db.prepare('INSERT INTO T (txt) VALUES (?)');
    for (let i = 0; i < 400; i++) ins.run('t');
    for (let i = 0; i < 400; i++) ins.run('y'.repeat(40_000));
    const read = (offset: number, limit: number, cap: number) => { const s = db.prepare('SELECT id, txt FROM T LIMIT ? OFFSET ?'); s.setReturnArrays(true); return readAll(s, [limit, offset], new RowCap(cap)); };
    expect(read(0, 400, 1e6)).toHaveLength(400); // the tiny ones
    expect(() => read(0, 800, 4e6)).toThrow('bc:tooLarge'); // 16 MB of memos against a cap of 4 MB
    expect(read(500, 1, 100)).toHaveLength(1); // one row alone, over the cap
    expect(() => read(500, 2, 100)).toThrow('bc:tooLarge');
  });
  it('a page of a query or a server is checked once it is made', () => {
    expect(() => capped(10, { rows: ['x'.repeat(20), 'y'.repeat(20)] })).toThrow('bc:tooLarge');
    expect(capped(10, { rows: ['x'.repeat(20)] }).rows).toHaveLength(1);
    expect(capped(undefined, { rows: ['x'.repeat(20), 'y'] }).rows).toHaveLength(2);
  });
});

describe('an Add-mode (among) read of a table counts the rows as it reads them', () => {
  it('over the cap with more than one row it is bc:tooLarge, one row alone never, no cap reads all', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcamong-'));
    try {
      createBaseFile(path.join(dir, 'a.basecraft'), '0.0.0');
      const db = openBaseFile(path.join(dir, 'a.basecraft'), 'write', '0.0.0').db;
      createTable(db, { name: 'T', fields: [{ name: 'Id', props: defaultProps('autoNumber') }, { name: 'M', props: defaultProps('longText') }] });
      for (let i = 0; i < 20; i++) db.prepare('INSERT INTO T (M) VALUES (?)').run('y'.repeat(10_000));
      const d = tableDesign(db, 'T'), ids = Array.from({ length: 20 }, (_, i) => i + 1), req = { offset: 0, limit: 20 };
      expect(() => readRowsAmong(db, d, ids, req, 'en-US', [], 50_000)).toThrow('bc:tooLarge');
      expect(readRowsAmong(db, d, ids, { offset: 0, limit: 1 }, 'en-US', [], 50).rows).toHaveLength(1);
      expect(readRowsAmong(db, d, ids, req, 'en-US', []).rows).toHaveLength(20);
      db.close();
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('the browser asks a page again in halves', () => {
  it('joins the halves into the page it asked for, down to one row', async () => {
    const all = Array.from({ length: 37 }, (_, i) => ({ rowid: i + 1, values: [i] }));
    const calls: number[] = [];
    const send = async (_ch: string, args: unknown[]) => {
      const r = args[1] as { offset: number; limit: number };
      calls.push(r.limit);
      if (r.limit > 3) throw new Error('bc:tooLarge');
      return { rows: all.slice(r.offset, r.offset + r.limit), total: 37 };
    };
    const got = (await inHalves(send, 'rowsPage', ['T', { offset: 5, limit: 30 }])) as { rows: unknown[]; total: number };
    expect(got.rows).toEqual(all.slice(5, 35));
    expect(got.total).toBe(37);
    const one = async () => { throw new Error('bc:tooLarge'); };
    await expect(inHalves(one, 'rowsPage', ['T', { offset: 0, limit: 1 }])).rejects.toThrow('bc:tooLarge');
    await expect(inHalves(async () => { throw new Error('bc:notFound'); }, 'rowsPage', ['T', { offset: 0, limit: 8 }])).rejects.toThrow('bc:notFound');
  });
  it('pictures too: the first files of many records, the shared pictures of a form', async () => {
    const ids = Array.from({ length: 11 }, (_, i) => i + 1), names = ids.map((i) => `p${i}`);
    const few = (l: unknown[]) => { if (l.length > 3) throw new Error('bc:tooLarge'); };
    const faces = async (_ch: string, a: unknown[]) => { const l = a[2] as number[]; few(l); return l.map((i) => (i % 4 ? { name: `f${i}` } : null)); };
    expect(await inHalves(faces, 'attFaces', ['T', 'Photos', ids])).toEqual(ids.map((i) => (i % 4 ? { name: `f${i}` } : null)));
    const pictures = async (_ch: string, a: unknown[]) => { const l = a[0] as string[]; few(l); return Object.fromEntries(l.filter((n) => n !== 'p5').map((n) => [n, `data:${n}`])); };
    expect(await inHalves(pictures, 'resourcesGet', [names])).toEqual(Object.fromEntries(names.filter((n) => n !== 'p5').map((n) => [n, `data:${n}`])));
    await expect(inHalves(async () => { throw new Error('bc:tooLarge'); }, 'resourcesGet', [['p1']])).rejects.toThrow('bc:tooLarge');
  });
  it('an Add-mode (among) page too large is cut by offset and limit only: its list of keys is never split, so the pages stay the right ones', async () => {
    const ids = Array.from({ length: 20 }, (_, i) => 100 + i), seen: unknown[][] = [];
    const send = async (_ch: string, a: unknown[]) => {
      const r = a[1] as { offset: number; limit: number; rowids: number[]; among?: boolean };
      seen.push(r.rowids);
      if (r.limit > 3) throw new Error('bc:tooLarge');
      return { rows: ids.slice(r.offset, r.offset + r.limit).map((x) => [x]), rowids: ids.slice(r.offset, r.offset + r.limit) };
    };
    const got = (await inHalves(send, 'sourcesPage', [{ kind: 'table', name: 'T' }, { offset: 4, limit: 10, rowids: ids, among: true }])) as { rows: unknown[][] };
    expect(got.rows.map((x) => x[0])).toEqual(ids.slice(4, 14));
    expect(seen.every((x) => x.length === ids.length)).toBe(true);
  });
});
