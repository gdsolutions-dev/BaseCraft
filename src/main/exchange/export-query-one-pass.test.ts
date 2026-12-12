// An export of a query runs the query once (its statement stays open from page to page) and writes the very bytes the pages by offset wrote:
// every writer is also driven here by pageSource's offsets (the way an export read a query before), on each shape of query.
import JSZip from 'jszip';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { RiskProbe } from '../db/location-risk';
import { createTable } from '../db/schema';
import { saveRelation } from '../db/relations';
import { Session } from '../session';
import { defaultExportSpec, type ExportSource } from '../../shared/exchange';
import { localeInfo } from '../../shared/locale-format';
import { f, t } from '../../shared/test-fixtures';
import { EXPORT_PAGE, writeTextExport } from './export-text';
import { EXPORT_COPY } from '../query/source';
import { writeMarkupExport } from './export-markup';
import { writeRtfExport } from './export-rtf';
import { writeDbfExport } from './export-dbf';
import { writeExcelExport } from './export-excel';

const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:/Users/x', windowsDriveType: () => 3 };
const ROWS = EXPORT_PAGE * 2 + 700; // three pages
const spec = { ...defaultExportSpec(localeInfo('fr-FR')), encoding: 'utf-8' as const };
const words = { yes: 'Vrai', no: 'Faux' };
const info = localeInfo('fr-FR');

let dir = '', session: Session, db: DatabaseSync;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcone-'));
  session = Session.create(path.join(dir, 'k.basecraft'), { appVersion: '0.0.0', region: 'fr-FR', probe, sessionId: 'a' });
  db = (session as unknown as { db: DatabaseSync }).db;
  createTable(db, t('T', [f('N', 'number'), f('G', 'shortText'), f('H', 'shortText')]));
  createTable(db, t('U', [f('G', 'shortText'), f('Label', 'shortText')]));
  const ins = db.prepare('INSERT INTO "T" ("N", "G", "H") VALUES (?, ?, ?)');
  db.exec('BEGIN');
  for (let i = 1; i <= ROWS; i++) ins.run(i, `g${i % 7}`, i % 2 ? 'odd' : 'even');
  db.exec('COMMIT');
  for (let g = 0; g < 7; g++) db.prepare('INSERT INTO "U" ("G", "Label") VALUES (?, ?)').run(`g${g}`, `Group ${g}`);
});
afterEach(() => {
  session.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const sql = (s: string): ExportSource => ({ ref: { kind: 'sql', sql: s } });
const SHAPES: Record<string, ExportSource> = {
  plain: sql('SELECT [T].* FROM [T]'),
  filter: sql('SELECT N, G FROM T WHERE N Mod 3 = 0'),
  join: sql('SELECT T.N, U.Label FROM T INNER JOIN U ON T.G = U.G'),
  sort: sql('SELECT N, G FROM T ORDER BY G, N DESC'),
  totals: sql('SELECT G, Count(N) AS C, Sum(N) AS S FROM T GROUP BY G'),
  union: sql('SELECT N, G FROM T WHERE N < 6000 UNION SELECT N, G FROM T WHERE N > 5000'),
  crosstab: sql('TRANSFORM Count(N) SELECT G FROM T GROUP BY G PIVOT H'),
  calculated: sql('SELECT N, N * 2 AS Twice, UCase(G) AS Up FROM T'),
  withSortAndFilter: { ref: { kind: 'sql', sql: 'SELECT N, G FROM T' }, sort: [{ field: 'N', dir: 'desc' }], filter: [{ field: 'N', criteria: '>100' }] },
};

/** What an export read before: every page asked at its offset. */
const byOffset = (src: ExportSource) => async (offset: number, limit: number) => {
  const { ref, params, sort, filter, where } = src;
  return session.pageSource(ref, { offset, limit, ...(sort ? { sort } : {}), ...(filter ? { filter } : {}), ...(params ? { params } : {}), ...(where !== undefined ? { where } : {}) });
};
const read = (p: string) => fs.readFileSync(p, 'latin1').replace(/generated="[^"]*"/, ''); // XML carries the time it was made

describe.each(Object.entries(SHAPES))('export of a query: %s', (_name, src) => {
  it('writes the bytes the pages by offset wrote (text, XML, HTML, RTF, dBASE, Excel)', async () => {
    const { fields } = await session.describeSource(src.ref, src.params);
    const page = byOffset(src);
    const p = (n: string) => path.join(dir, n);
    const texts = { ...words, info };
    await writeTextExport({ fields, spec, path: p('a.csv'), texts, page });
    await session.exportText(src, spec, p('b.csv'), words);
    expect(read(p('b.csv'))).toBe(read(p('a.csv')));
    for (const format of ['xml', 'html'] as const) {
      await writeMarkupExport({ format, name: 'Q', fields, path: p(`a.${format}`), texts, page });
      await session.exportMarkup(src, format, 'Q', p(`b.${format}`), words);
      expect(read(p(`b.${format}`))).toBe(read(p(`a.${format}`)));
    }
    await writeRtfExport({ name: 'Q', fields, path: p('a.rtf'), texts, page });
    await session.exportMarkup(src, 'rtf', 'Q', p('b.rtf'), words);
    expect(read(p('b.rtf'))).toBe(read(p('a.rtf')));
    await writeDbfExport({ fields, path: p('a.dbf'), page });
    await session.exportMarkup(src, 'dbf', 'Q', p('b.dbf'), words);
    expect(read(p('b.dbf'))).toBe(read(p('a.dbf')));
    await writeExcelExport({ fields, path: p('a.xlsx'), sheet: 'S', info, page });
    await session.exportExcel(src, p('b.xlsx'), 'S');
    const unzip = async (f: string) => { const z = await JSZip.loadAsync(fs.readFileSync(f)); return Promise.all(Object.keys(z.files).sort().map(async (n) => [n, await z.files[n]!.async('string')])); };
    expect(await unzip(p('b.xlsx'))).toEqual(await unzip(p('a.xlsx'))); // the content of every part: the zip's entry times differ
  }, 120_000);
});

describe('export of a query, the statement kept open', () => {
  const plain = SHAPES.plain!;
  const out = () => path.join(dir, 'out.csv');
  const written = () => fs.readFileSync(out(), 'utf8').split('\r\n').filter(Boolean).length - 1;

  it('runs the query once: no page by offset', async () => {
    const seen: number[] = [];
    const orig = session.pageSource.bind(session);
    session.pageSource = (ref, req) => { seen.push(req.offset); return orig(ref, req); };
    const r = await session.exportText(plain, spec, out(), words);
    expect(r).toMatchObject({ ok: true, rows: ROWS });
    expect(seen).toEqual([]); // the first page goes through the kept statement too
  }, 60_000);

  it('a record deleted while the export runs takes no other row out of the file', async () => {
    let deleted = false;
    const r = await session.exportText(plain, spec, out(), words, async () => {
      if (!deleted) { deleted = true; await session.delete('T', [1]); }
    });
    expect(r).toMatchObject({ ok: true, rows: ROWS });
    expect(written()).toBe(ROWS);
  });

  it('a stopped export releases its statement: the table can be written again at once', async () => {
    await expect(session.exportText(plain, spec, out(), words, async () => { throw new Error('bc:exportCancelled'); })).rejects.toThrow('bc:exportCancelled');
    const other = new (await import('node:sqlite')).DatabaseSync(path.join(dir, 'k.basecraft'));
    try { other.exec('PRAGMA busy_timeout=0'); other.prepare('UPDATE "T" SET "N" = "N" WHERE rowid = 1').run(); } finally { other.close(); }
  });

  it('reports progress on each page', async () => {
    const ticks: number[] = [];
    await session.exportText(plain, spec, out(), words, async (done) => { ticks.push(done); });
    expect(ticks).toEqual([EXPORT_PAGE, EXPORT_PAGE * 2, ROWS]);
  });
});

// A colleague's save must never wait for an export: between two pages no lock of the base file is held (journal mode DELETE: a statement left open keeps a read lock).
describe.each(['plain', 'filter', 'join', 'sort', 'totals', 'union', 'crosstab', 'calculated'])('a second connection writing between two pages of the export of a query: %s', (name) => {
  it('is never refused: no lock stays on the base between the pages', async () => {
    const other = new (await import('node:sqlite')).DatabaseSync(path.join(dir, 'k.basecraft'));
    other.exec('PRAGMA busy_timeout=0');
    let writes = 0;
    try {
      const r = await session.exportText(SHAPES[name]!, spec, path.join(dir, 'g.csv'), words, async () => {
        other.prepare('INSERT INTO "U" ("G", "Label") VALUES (?, ?)').run('zz', 'late'); // throws SQLITE_BUSY while a read lock is held
        writes++;
      });
      expect(r.ok).toBe(true);
      expect(writes).toBeGreaterThanOrEqual(['filter', 'totals', 'crosstab'].includes(name) ? 1 : 2); // the small results are one page
    } finally { other.close(); }
  }, 120_000);
});

describe('export of a query, a row deleted or changed before its page is read', () => {
  it('skips the deleted row, writes the changed one with its new value, and loses no other row (a short page does not end the export)', async () => {
    let done = false;
    const out = path.join(dir, 'm.csv');
    const r = await session.exportText(SHAPES.plain!, spec, out, words, async () => {
      if (done) return;
      done = true;
      db.exec('DELETE FROM "T" WHERE N = 6000');           // on the second page
      db.exec(`UPDATE "T" SET N = 777777 WHERE N = 6001`); // changed before it is read
    });
    expect(r).toMatchObject({ ok: true, rows: ROWS - 1 });
    const lines = fs.readFileSync(out, 'utf8').split('\r\n').filter(Boolean);
    expect(lines.length).toBe(ROWS - 1 + 1); // + header
    expect(lines.some((l) => l.startsWith('777777;') || l.startsWith('"777777"') || l.includes('777777'))).toBe(true);
    expect(lines.some((l) => /^6000[;,]/.test(l))).toBe(false);
  }, 60_000);
});

// The export's own temporary copy is not a change of the data (exportStamp counts total_changes): nobody else writing, no warning; a real write still shows.
describe.each(['plain', 'filter', 'join', 'sort', 'totals', 'union', 'calculated'])('the « data changed » warning of a query export: %s', (name) => {
  it('nobody else writes: no warning', async () => {
    const r = await session.exportText(SHAPES[name]!, spec, path.join(dir, 'w.csv'), words);
    expect(r.ok && r.warnings.changed).toBeUndefined();
  }, 60_000);
  it('another connection writes during the export: the warning shows', async () => {
    const other = new (await import('node:sqlite')).DatabaseSync(path.join(dir, 'k.basecraft'));
    try {
      let done = false;
      const r = await session.exportText(SHAPES[name]!, spec, path.join(dir, 'w2.csv'), words, async () => { if (!done) { done = true; other.prepare('INSERT INTO "U" ("G", "Label") VALUES (?, ?)').run('zz', 'late'); } });
      expect(r.ok && r.warnings.changed).toBe(true);
    } finally { other.close(); }
  }, 60_000);
});

// Values that must survive a copy, the shapes that cannot be read by key, and the ways a copy is refused.
describe('export of a query: odd values, parameters, outer join, copies refused', () => {
  const same = async (src: ExportSource, tag: string) => {
    const { fields } = await session.describeSource(src.ref, src.params);
    const a = path.join(dir, `${tag}-a.csv`), b = path.join(dir, `${tag}-b.csv`);
    await writeTextExport({ fields, spec, path: a, texts: { ...words, info }, page: byOffset(src) });
    const r = await session.exportText(src, spec, b, words);
    expect(r.ok).toBe(true);
    expect(fs.readFileSync(b, 'latin1')).toBe(fs.readFileSync(a, 'latin1'));
    return r;
  };
  beforeEach(() => {
    createTable(db, t('V', [f('N', 'number'), f('S', 'shortText'), f('B', 'shortText')]));
    const ins = db.prepare('INSERT INTO "V" ("N", "S", "B") VALUES (?, ?, ?)');
    db.exec('PRAGMA ignore_check_constraints = ON; BEGIN'); // values the field rules would refuse: what a file holds after another tool wrote it
    for (let i = 1; i <= ROWS; i++) ins.run(i % 5 === 0 ? 9007199254740991n : i, i % 7 === 0 ? `a\u0000b${i}` : i % 11 === 0 ? '' : i % 13 === 0 ? null : `s${i}`, i % 3 === 0 ? Buffer.from([0, 1, 2, i % 256]) : null);
    db.exec('COMMIT; PRAGMA ignore_check_constraints = OFF');
  });
  it('integers beyond 2^53, NUL in a text, a blob, Null and empty: the same bytes (copy of the rows, keys, rows after the key)', async () => {
    await same(sql('SELECT N, S, B FROM V'), 'odd-plain');
    await same(sql('SELECT N, S, B FROM V ORDER BY S, N'), 'odd-sort');
    await same(sql('SELECT N, S, B, N + 1 AS M FROM V'), 'odd-calc');
    await same(sql('SELECT V.N, V.S, V.B, U.Label FROM V INNER JOIN U ON V.S = U.G'), 'odd-join');
  }, 120_000);
  it('a parameter query', async () => {
    await same({ ref: { kind: 'sql', sql: 'PARAMETERS P Long; SELECT N, G FROM T WHERE N > P ORDER BY N DESC' }, params: { P: 100 } }, 'param-sort');
    await same({ ref: { kind: 'sql', sql: 'PARAMETERS P Long; SELECT N, G FROM T WHERE N > P' }, params: { P: 100 } }, 'param-plain');
  }, 120_000);
  it('an outer join (rows without a key record, a key twice)', async () => {
    await same(sql('SELECT U.G, T.N FROM U LEFT JOIN T ON U.G = T.G'), 'outer');
    await same(sql('SELECT T.N, U.Label FROM T LEFT JOIN U ON T.H = U.G'), 'outer2');
    await same(sql('SELECT DISTINCT G, H, N Mod 50 AS K FROM T'), 'distinct');
    await same(sql('SELECT TOP 8000 N, G FROM T'), 'top');
  }, 120_000);
  it('a copy of rows above the size limit is not made: the pages are read by offset', async () => {
    const lowered = EXPORT_COPY.limit;
    EXPORT_COPY.limit = 1000;
    try {
      await same(SHAPES.join!, 'big');
      expect((db.prepare("SELECT count(*) AS n FROM sqlite_temp_master WHERE name LIKE 'bcx_export%'").get() as { n: number }).n).toBe(0);
    } finally { EXPORT_COPY.limit = lowered; }
  }, 120_000);
  it('a copy that cannot be made for lack of room: the pages are read by offset, the same bytes', async () => {
    const src = SHAPES.join!;
    const { fields } = await session.describeSource(src.ref);
    const a = path.join(dir, 'room-a.csv');
    await writeTextExport({ fields, spec, path: a, texts: { ...words, info }, page: byOffset(src) });
    let tight = false;
    const r = await session.exportText(src, spec, path.join(dir, 'room-b.csv'), words, async () => { if (!tight) { tight = true; db.exec('PRAGMA temp.max_page_count = 5'); } });   // after the first page, before the copy
    db.exec('PRAGMA temp.max_page_count = 1073741823');
    expect(r.ok).toBe(true);
    expect(fs.readFileSync(path.join(dir, 'room-b.csv'), 'latin1')).toBe(fs.readFileSync(a, 'latin1'));
  }, 120_000);
  it('the first page reads no copy: a Stop at the first tick leaves nothing in the temporary storage; a one-page result neither', async () => {
    let seen = -1;
    await expect(session.exportText(SHAPES.sort!, spec, path.join(dir, 's.csv'), words, async () => {
      seen = (db.prepare("SELECT count(*) AS n FROM sqlite_temp_master WHERE name LIKE 'bcx_export%'").get() as { n: number }).n;
      throw new Error('bc:exportCancelled');
    })).rejects.toThrow('bc:exportCancelled');
    expect(seen).toBe(0);
    await session.exportText(SHAPES.totals!, spec, path.join(dir, 's2.csv'), words);
    expect((db.prepare("SELECT count(*) AS n FROM sqlite_temp_master WHERE name LIKE 'bcx_export%'").get() as { n: number }).n).toBe(0);
  });
  it('every copy is dropped when the export ends', async () => {
    for (const n of ['sort', 'join', 'calculated', 'union']) await session.exportText(SHAPES[n]!, spec, path.join(dir, `d${n}.csv`), words);
    expect((db.prepare("SELECT count(*) AS n FROM sqlite_temp_master WHERE name LIKE 'bcx_export%'").get() as { n: number }).n).toBe(0);
  }, 120_000);
  it('rows added or deleted while a query without sort is exported follow the table rule', async () => {
    let done = false;
    const out = path.join(dir, 'tr.csv');
    const r = await session.exportText(SHAPES.plain!, spec, out, words, async () => {
      if (done) return;
      done = true;
      db.exec('DELETE FROM "T" WHERE N <= 10');   // already written
      db.prepare('INSERT INTO "T" ("N", "G", "H") VALUES (?, ?, ?)').run(ROWS + 1, 'g0', 'odd');   // after the last one
    });
    expect(r).toMatchObject({ ok: true, rows: ROWS + 1 });
  }, 60_000);
});

// A query over a saved query, a derived order, a fan-out or a TOP keeps the order of the query it reads: never "the rows after the last key".
describe('export of a query over a saved query, a text or composite key, an indexed filter', () => {
  const lines = (p: string) => fs.readFileSync(p, 'utf8').split('\r\n').filter(Boolean);
  const SRC: Record<string, ExportSource> = {
    savedSorted: sql('SELECT N, G FROM QSort'),
    savedJoin: sql('SELECT N, Label FROM QJoin'),
    savedTop: sql('SELECT N, G FROM QTop'),
    queryOnQuery: sql('SELECT N, G FROM QOnQ'),
    indexed: sql("SELECT N, G FROM T WHERE G >= 'g0'"),   // a range on the indexed column, three pages
    caseFilter: sql("SELECT N, G FROM T WHERE G = 'G3'"),   // judged in JavaScript: main's path
  };
  beforeEach(() => {
    session.saveObject('query', 'QSort', { formatVersion: '1.0', sql: 'SELECT N, G FROM T ORDER BY G, N DESC' }, null);
    session.saveObject('query', 'QJoin', { formatVersion: '1.0', sql: 'SELECT T.N, U.Label FROM T INNER JOIN U ON T.G = U.G' }, null);
    session.saveObject('query', 'QTop', { formatVersion: '1.0', sql: 'SELECT TOP 20000 N, G FROM T ORDER BY G, N' }, null);
    session.saveObject('query', 'QOnQ', { formatVersion: '1.0', sql: 'SELECT N, G FROM QSort' }, null);
    db.exec('CREATE INDEX "ix_T_G" ON "T" ("G")');
  });
  it.each(Object.keys(SRC))('%s: the bytes of the pages by offset when nothing changes', async (name) => {
    const src = SRC[name]!, { fields } = await session.describeSource(src.ref);
    const a = path.join(dir, 's-a.csv'), b = path.join(dir, 's-b.csv');
    await writeTextExport({ fields, spec, path: a, texts: { ...words, info }, page: byOffset(src) });
    expect((await session.exportText(src, spec, b, words)).ok).toBe(true);
    expect(fs.readFileSync(b, 'latin1')).toBe(fs.readFileSync(a, 'latin1'));
  }, 120_000);
  it.each(Object.keys(SRC))('%s: a row deleted and a row added after page 2 loses and repeats no other row', async (name) => {
    const src = SRC[name]!, { fields } = await session.describeSource(src.ref);
    const a = path.join(dir, 'c-a.csv'), b = path.join(dir, 'c-b.csv');
    await writeTextExport({ fields, spec, path: a, texts: { ...words, info }, page: byOffset(src) });
    const base = lines(a), gone = base[base.length - 6]!, goneN = Number(gone.split(';')[0]);   // a row of page 3
    let ticks = 0;
    const r = await session.exportText(src, spec, b, words, async () => {
      if (++ticks !== 2) return;
      db.exec(`DELETE FROM "T" WHERE N = ${goneN}`);
      db.exec("INSERT INTO \"T\" (N, G, H) VALUES (-1, 'g3', 'odd')");
    });
    expect(r.ok).toBe(true);
    const got = lines(b);
    expect(new Set(got).size).toBe(got.length);                       // nothing repeated
    const left = base.filter((l) => !(name === 'savedJoin' ? l.startsWith(`${goneN};`) : l === gone));
    expect(got.filter((l) => !l.startsWith('-1;') && !l.startsWith('"-1"'))).toEqual(expect.arrayContaining(left.filter((l) => !(gone && l === gone))));
    expect(gone).toBeDefined();                                         // something was really deleted
    if (name === 'indexed') expect(got.includes(gone!)).toBe(false);
    // the row added after page 2: read by key (A, the indexed filter), its key is after the last one read, so it is exported as for a table; from a copy (B) it is not
    const added = got.some((l) => l.startsWith('-1;') || l.startsWith('"-1"'));
    expect(added).toBe(name === 'indexed');   // read by key: the deleted row is skipped; a copy of the rows keeps it, as at the start
  }, 120_000);
  it('a text primary key and a composite key: the read uses the real rowid, the same bytes, a deleted row skipped', async () => {
    createTable(db, t('K', [f('Code', 'shortText', { primaryKey: true }), f('V', 'number')]));
    const ins = db.prepare('INSERT INTO "K" ("Code", "V") VALUES (?, ?)');
    db.exec('BEGIN'); for (let i = 1; i <= ROWS; i++) ins.run(`c${String(ROWS - i).padStart(6, '0')}`, i); db.exec('COMMIT');
    const src = sql('SELECT Code, V FROM K');
    const { fields } = await session.describeSource(src.ref);
    const a = path.join(dir, 'k-a.csv'), b = path.join(dir, 'k-b.csv');
    await writeTextExport({ fields, spec, path: a, texts: { ...words, info }, page: byOffset(src) });
    expect((await session.exportText(src, spec, b, words)).ok).toBe(true);
    expect(fs.readFileSync(b, 'latin1')).toBe(fs.readFileSync(a, 'latin1'));
    let ticks = 0;
    const r = await session.exportText(src, spec, path.join(dir, 'k-c.csv'), words, async () => { if (++ticks === 1) db.exec('DELETE FROM "K" WHERE V = 7000'); });
    expect(r).toMatchObject({ ok: true, rows: ROWS - 1 });
  }, 120_000);
});

describe('the copy is refused only for lack of room, by the result code', () => {
  it('FULL, IOERR, CANTOPEN, NOMEM and TOOBIG (with an extended code too) are room errors; busy, a plain message and anything else are not', async () => {
    const { noRoom } = await import('../query/source');
    for (const code of [13, 10, 14, 7, 18, 13 | (2 << 8), 10 | (12 << 8)]) expect(noRoom(Object.assign(new Error('x'), { errcode: code }))).toBe(true);
    for (const code of [5, 6, 11, 1]) expect(noRoom(Object.assign(new Error('database or disk is full'), { errcode: code }))).toBe(false);
    expect(noRoom(new Error('database or disk is full'))).toBe(false);
    expect(noRoom(null)).toBe(false);
  });
});

describe('multivalued and attachment columns: filled at read time on every path', () => {
  it('the same bytes as the pages by offset, read by key (A) and from a copy (B)', async () => {
    createTable(db, t('Cl', [f('N', 'autoNumber', { primaryKey: true }), f('Nom', 'shortText'), f('Pieces', 'attachment')]));
    createTable(db, { ...t('Cl_Col', [f('N', 'number', { numberSize: 'longInteger', primaryKey: true }), f('Col', 'shortText', { primaryKey: true })]), extra: { accessMultivalue: { table: 'Cl', field: 'Col', after: 'Nom' } } });
    saveRelation(db, { name: '', parentTable: 'Cl', parentFields: ['N'], childTable: 'Cl_Col', childFields: ['N'], enforce: true, cascadeUpdate: true, cascadeDelete: true, joinType: 1 }, null, localeInfo('en-US'));
    const ins = db.prepare('INSERT INTO "Cl" ("Nom") VALUES (?)');
    db.exec('BEGIN'); for (let i = 1; i <= ROWS; i++) ins.run(`n${i % 100}`); db.exec('COMMIT');
    for (const id of [1, 5001, 5002, 10000]) { db.prepare('INSERT INTO "Cl_Col" ("N", "Col") VALUES (?, ?)').run(id, 'red'); db.prepare('INSERT INTO "Cl_Col" ("N", "Col") VALUES (?, ?)').run(id, 'blue'); session.attachmentAdd('Cl', 'Pieces', id, [{ name: 'a.txt', data: new Uint8Array([65]) }]); }
    for (const q of ['SELECT * FROM Cl', 'SELECT * FROM Cl ORDER BY Nom']) {
      const src = sql(q), { fields } = await session.describeSource(src.ref);
      const a = path.join(dir, 'm-a.csv'), b = path.join(dir, 'm-b.csv');
      await writeTextExport({ fields, spec, path: a, texts: { ...words, info }, page: byOffset(src) });
      expect((await session.exportText(src, spec, b, words)).ok).toBe(true);
      expect(fs.readFileSync(b, 'latin1')).toBe(fs.readFileSync(a, 'latin1'));
      expect(fs.readFileSync(b, 'latin1')).toMatch(/red/);
    }
  }, 120_000);
});

// Path A needs page 1 in rowid order: every filter shape over an indexed column is compared with the pages by offset, over three pages.
describe('rows after the last key: page 1 follows the rowid whatever the index used by the filter', () => {
  const N3 = 16000;
  const FILTERS = ['A > 500', 'A <= 15000', 'A Between 100 And 15500', 'G In (0, 1, 2)', "S Like 'k*'", 'Z Is Not Null', 'Z Is Null', 'A > 14000 Or B < 12000', "S > 'k00500'", "S < 'k15000'", 'D >= #2020-06-01#', 'D < #2040-01-01#', 'B > 100 And G = 1'];
  const identical = async (q: string, tag: string) => {
    const src = sql(q), { fields } = await session.describeSource(src.ref);
    const a = path.join(dir, `${tag}-a.csv`), b = path.join(dir, `${tag}-b.csv`);
    await writeTextExport({ fields, spec, path: a, texts: { ...words, info }, page: byOffset(src) });
    expect((await session.exportText(src, spec, b, words)).ok).toBe(true);
    expect(fs.readFileSync(b, 'latin1')).toBe(fs.readFileSync(a, 'latin1'));
  };
  beforeEach(() => {
    createTable(db, t('P', [f('N', 'autoNumber', { primaryKey: true }), f('A', 'number'), f('B', 'number'), f('G', 'number'), f('Z', 'number'), f('S', 'shortText'), f('D', 'dateTime')]));
    const ins = db.prepare('INSERT INTO "P" ("A", "B", "G", "Z", "S", "D") VALUES (?, ?, ?, ?, ?, ?)');
    db.exec('PRAGMA ignore_check_constraints = ON; BEGIN');
    for (let i = 1; i <= N3; i++) ins.run(i, (i * 7919) % N3, i % 4, i % 5 === 0 ? null : i, 'k' + String(N3 - i).padStart(5, '0'), new Date(Date.UTC(2060, 0, 1) - i * 86_400_000).toISOString().slice(0, 10));
    db.exec('COMMIT; DELETE FROM "P" WHERE N % 10 = 3; PRAGMA ignore_check_constraints = OFF');   // gaps in the AutoNumber
    for (const c of ['A', 'B', 'G', 'Z', 'S', 'D']) db.exec(`CREATE INDEX "ix_P_${c}" ON "P" ("${c}")`);
  });
  it.each(FILTERS)('%s', async (flt) => { await identical(`SELECT N, A, S FROM P WHERE ${flt}`, 'ord'); }, 120_000);
  it('an AutoNumber with gaps, and negative or very large keys', async () => {
    await identical('SELECT N, A FROM P', 'gaps');
    createTable(db, t('Q', [f('K', 'number', { primaryKey: true, numberSize: 'longInteger' }), f('V', 'shortText')]));
    db.exec('PRAGMA ignore_check_constraints = ON; BEGIN');
    const ins = db.prepare('INSERT INTO "Q" ("K", "V") VALUES (?, ?)');
    for (let i = 0; i < 11000; i++) ins.run(i % 2 ? -(i * 100003) : 2 ** 40 + i * 99991, 'v' + i);
    db.exec('COMMIT; PRAGMA ignore_check_constraints = OFF');
    await identical('SELECT K, V FROM Q', 'neg');
    await identical('SELECT K, V FROM Q WHERE K > -900000000', 'neg2');
  }, 120_000);
});

describe('a multivalued .Value in the select list: a page boundary inside the values of one row', () => {
  it('no value lost or repeated (the same bytes as the pages by offset)', async () => {
    createTable(db, t('E', [f('N', 'autoNumber', { primaryKey: true }), f('Nom', 'shortText')]));
    createTable(db, { ...t('E_Sk', [f('N', 'number', { numberSize: 'longInteger', primaryKey: true }), f('Sk', 'shortText', { primaryKey: true })]), extra: { accessMultivalue: { table: 'E', field: 'Sk', after: 'Nom' } } });
    saveRelation(db, { name: '', parentTable: 'E', parentFields: ['N'], childTable: 'E_Sk', childFields: ['N'], enforce: true, cascadeUpdate: true, cascadeDelete: true, joinType: 1 }, null, localeInfo('en-US'));
    db.exec('BEGIN');
    const ie = db.prepare('INSERT INTO "E" ("Nom") VALUES (?)'), isk = db.prepare('INSERT INTO "E_Sk" ("N", "Sk") VALUES (?, ?)');
    for (let i = 1; i <= 3000; i++) { ie.run(`n${i}`); for (let k = 0; k < 5; k++) isk.run(i, `s${k}`); }   // 15,000 output rows: 5000 falls after 1000 whole rows, 4999 would split one
    db.exec('COMMIT');
    for (const q of ['SELECT E.N, E.Sk.Value FROM E', 'SELECT E.N, E.Sk.Value FROM E WHERE E.N > 1']) {
      const src = sql(q), { fields } = await session.describeSource(src.ref);
      const a = path.join(dir, 'v-a.csv'), b = path.join(dir, 'v-b.csv');
      await writeTextExport({ fields, spec, path: a, texts: { ...words, info }, page: byOffset(src) });
      const r = await session.exportText(src, spec, b, words);
      expect(r.ok).toBe(true);
      expect(fs.readFileSync(b, 'latin1')).toBe(fs.readFileSync(a, 'latin1'));
      const got = fs.readFileSync(b, 'utf8').split('\r\n').filter(Boolean);
      expect(new Set(got).size).toBe(got.length);
      expect(got.length).toBe(1 + (q.includes('> 1') ? 2999 : 3000) * 5);
    }
  }, 120_000);
});
