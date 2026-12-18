// A sorted export writes the very rows, in the very order, the datasheet pages (pageSource by offset) give for the same source and sort, with or without an index on the sort column:
// the export's key copy must break ties as the page statement does (a covering index changes the order SQLite walks the rows in).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { createTable } from '../db/schema';
import { Session } from '../session';
import { defaultExportSpec, type ExportSource } from '../../shared/exchange';
import { localeInfo } from '../../shared/locale-format';
import { f, t } from '../../shared/test-fixtures';
import { EXPORT_COPY } from '../query/source';
import { EXPORT_PAGE, writeTextExport } from './export-text';

const probe = { platform: 'win32', env: {}, homedir: 'C:/Users/x', windowsDriveType: () => 3 } as never;
const ROWS = EXPORT_PAGE * 2 + 700;
const spec = { ...defaultExportSpec(localeInfo('fr-FR')), encoding: 'utf-8' as const };
const words = { yes: 'Vrai', no: 'Faux' };
const info = localeInfo('fr-FR');
const G = ['a', 'A', 'b', 'B', 'é', 'e', 'E', 'É', 'z', 'Z', '10', '9', '2', 'ab', 'aB', ''];
let dir = '', session: Session, db: DatabaseSync;
const sql = (s: string, extra: Partial<ExportSource> = {}): ExportSource => ({ ref: { kind: 'sql', sql: s }, ...extra } as ExportSource);
const tab = (extra: Partial<ExportSource>): ExportSource => ({ ref: { kind: 'table', name: 'T' }, ...extra } as ExportSource);
const SHAPES: Record<string, ExportSource> = {
  t_G: tab({ sort: [{ field: 'G', dir: 'asc' }] }),
  t_Gd: tab({ sort: [{ field: 'G', dir: 'desc' }] }),
  t_GD: tab({ sort: [{ field: 'G', dir: 'desc' }, { field: 'D', dir: 'asc' }] }),
  t_D: tab({ sort: [{ field: 'D', dir: 'asc' }] }),
  t_Dd: tab({ sort: [{ field: 'D', dir: 'desc' }] }),
  t_X: tab({ sort: [{ field: 'X', dir: 'asc' }] }),
  t_Num: tab({ sort: [{ field: 'M', dir: 'desc' }] }),
  t_Y: tab({ sort: [{ field: 'Y', dir: 'asc' }] }),
  t_filter: tab({ sort: [{ field: 'G', dir: 'asc' }], filter: [{ field: 'N', criteria: '>100 And <9000' }] }),
  t_filterOr: tab({ sort: [{ field: 'G', dir: 'asc' }], filter: [{ field: 'N', criteria: '<100 Or >9000' }] }),
  t_whereOr: tab({ sort: [{ field: 'G', dir: 'asc' }], where: '[N] < 100 OR [N] > 9000' }),
  q_dsG: sql('SELECT N, G, D FROM T', { sort: [{ field: 'G', dir: 'asc' }] }),
  q_dsGd: sql('SELECT N, G, D FROM T', { sort: [{ field: 'G', dir: 'desc' }] }),
  q_dsGD: sql('SELECT N, G, D FROM T', { sort: [{ field: 'G', dir: 'asc' }, { field: 'D', dir: 'desc' }] }),
  q_dsD: sql('SELECT * FROM T', { sort: [{ field: 'D', dir: 'asc' }] }),
  q_dsX: sql('SELECT * FROM T', { sort: [{ field: 'X', dir: 'asc' }] }),
  q_ownG: sql('SELECT N, G, H FROM T ORDER BY G'),
  q_ownGdesc: sql('SELECT N, G, H FROM T ORDER BY G DESC'),
  q_ownD: sql('SELECT N, D, H FROM T ORDER BY D'),
  q_ownMd: sql('SELECT N, M, G FROM T ORDER BY M DESC'),
  q_ownY: sql('SELECT N, Y, G FROM T ORDER BY Y DESC, G'),
  q_ownGD: sql('SELECT N, G, D FROM T ORDER BY G DESC, D'),
  q_ownAndDsD: sql('SELECT N, G, D FROM T ORDER BY D DESC', { sort: [{ field: 'G', dir: 'asc' }] }),
  q_ownUnselected: sql('SELECT N, H FROM T ORDER BY G'),
  q_ownExpr: sql('SELECT N, G FROM T ORDER BY UCase(G), Len(H)'),
  q_ownAndDs: sql('SELECT N, G, H FROM T ORDER BY H', { sort: [{ field: 'G', dir: 'asc' }] }),
  q_top: sql('SELECT TOP 6500 N, G FROM T ORDER BY G'),
  q_topDs: sql('SELECT TOP 6500 N, G FROM T ORDER BY G', { sort: [{ field: 'G', dir: 'desc' }] }),
  q_topNoOrder: sql('SELECT TOP 6500 N, G FROM T'),
  q_distinctDs: sql('SELECT DISTINCT G, H, N Mod 50 AS K FROM T', { sort: [{ field: 'K', dir: 'asc' }] }),
  q_calc: sql('SELECT N, UCase(G) AS U, N Mod 7 AS K FROM T', { sort: [{ field: 'K', dir: 'asc' }] }),
  q_filterDs: sql('SELECT N, G FROM T', { sort: [{ field: 'G', dir: 'asc' }], filter: [{ field: 'N', criteria: '>100' }] }),
  q_join: sql('SELECT T.N, U.Label FROM T INNER JOIN U ON T.G = U.G', { sort: [{ field: 'Label', dir: 'asc' }] }),
  q_joinOwn: sql('SELECT T.N, U.Label FROM T INNER JOIN U ON T.G = U.G ORDER BY U.Label'),
  // read in stages (query/source.ts `staged`): the rows before the sort in chunks of the first table's rowids, then the query over that copy
  q_leftJoin: sql('SELECT T.N, U.Label FROM T LEFT JOIN U ON T.G = U.G', { sort: [{ field: 'Label', dir: 'desc' }, { field: 'N', dir: 'asc' }] }),
  q_fanOut: sql('SELECT T.N, V.Tag FROM T INNER JOIN V ON T.G = V.G', { sort: [{ field: 'Tag', dir: 'asc' }] }),
  q_fanOutOwn: sql('SELECT T.N, V.Tag FROM T INNER JOIN V ON T.G = V.G ORDER BY V.Tag DESC'),
  q_joinTop: sql('SELECT TOP 3000 T.N, U.Label FROM T INNER JOIN U ON T.G = U.G ORDER BY T.D DESC, T.N'),
  q_joinTopDs: sql('SELECT TOP 3000 T.N, U.Label FROM T INNER JOIN U ON T.G = U.G ORDER BY T.D DESC', { sort: [{ field: 'Label', dir: 'asc' }] }),
  q_topTies: sql('SELECT TOP 100 N, G FROM T ORDER BY G', { sort: [{ field: 'N', dir: 'desc' }] }),
  q_topPercent: sql('SELECT TOP 10 PERCENT N, G FROM T ORDER BY M'),
  q_ownExprDs: sql('SELECT N, G, H FROM T ORDER BY Len(H) & G', { sort: [{ field: 'N', dir: 'desc' }] }),
  q_ownExprMix: sql('SELECT N, G FROM T WHERE N < 100 OR N > 9000 ORDER BY UCase(G) DESC, N Mod 7'),
  q_distinctOwn: sql('SELECT DISTINCT G, N Mod 4000 AS K FROM T ORDER BY G DESC'),
  q_distinctPlain: sql('SELECT DISTINCT G, N Mod 4000 AS K FROM T'),
  q_distinctTop: sql('SELECT DISTINCT TOP 3000 G, N Mod 4000 AS K FROM T ORDER BY G', { sort: [{ field: 'K', dir: 'desc' }] }),
  q_distinctFilter: sql('SELECT DISTINCT G, N Mod 50 AS K FROM T', { sort: [{ field: 'G', dir: 'asc' }], filter: [{ field: 'K', criteria: '>10' }] }),
  q_groupDs: sql('SELECT G, Count(*) AS Cnt, Sum(N) AS S FROM T GROUP BY G', { sort: [{ field: 'Cnt', dir: 'desc' }, { field: 'G', dir: 'asc' }] }),   // totals: kept as before
  q_groupOwn: sql('SELECT G, H, Count(*) AS Cnt, Min(N) AS Lo FROM T GROUP BY G, H ORDER BY Count(*) DESC, G'),
  q_groupNone: sql('SELECT G, Count(*) AS Cnt, Max(D) AS Hi FROM T GROUP BY G'),
  q_groupHaving: sql('SELECT G, Avg(N) AS A, Count(*) AS Cnt FROM T WHERE N Mod 3 <> 0 GROUP BY G HAVING Count(*) > 3', { sort: [{ field: 'A', dir: 'asc' }] }),
  q_groupFn: sql('SELECT UCase(G) AS U, Len(H) AS L, Sum(N) AS S FROM T GROUP BY UCase(G), Len(H)', { sort: [{ field: 'S', dir: 'desc' }] }),
  q_totalOnly: sql('SELECT Count(*) AS Cnt, Sum(N) AS S, Min(G) AS Lo FROM T'),
  q_groupFilter: sql('SELECT G, Count(*) AS Cnt FROM T GROUP BY G', { sort: [{ field: 'G', dir: 'asc' }], filter: [{ field: 'Cnt', criteria: '>5' }] }),
  q_distinctCopy: sql('SELECT DISTINCT G, H FROM T', { sort: [{ field: 'H', dir: 'desc' }] }),
  q_distinctCopyOwn: sql('SELECT DISTINCT G, N Mod 4000 AS K FROM T ORDER BY G DESC'),
  q_rightJoin: sql('SELECT T.N, U.Label FROM T RIGHT JOIN U ON T.G = U.G', { sort: [{ field: 'N', dir: 'asc' }] }),   // the first table on the nullable side: kept as before
};
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcsortorder-'));
  session = Session.create(path.join(dir, 'k.basecraft'), { appVersion: '0.0.0', region: 'fr-FR', probe, sessionId: 'a' });
  db = (session as unknown as { db: DatabaseSync }).db;
  createTable(db, t('T', [f('N', 'number'), f('G', 'shortText'), f('H', 'shortText'), f('D', 'dateTime'), f('X', 'shortText'), f('M', 'number'), f('Y', 'yesNo')]));
  createTable(db, t('U', [f('G', 'shortText'), f('Label', 'shortText')]));
  const ins = db.prepare('INSERT INTO "T" ("N","G","H","D","X","M","Y") VALUES (?,?,?,?,?,?,?)');
  db.exec('BEGIN');
  for (let i = 1; i <= ROWS; i++) ins.run(i, i % 11 === 0 ? null : G[(i * 7) % G.length]!, i % 3 ? 'odd' : 'even', i % 13 === 0 ? null : '2024-01-0' + (1 + (i % 9)) + ' 00:00:00', String((i * 17) % 40), i % 17 === 0 ? null : (i % 25) / 4, i % 2);
  db.exec('COMMIT');
  for (const g of G) db.prepare('INSERT INTO "U" ("G","Label") VALUES (?,?)').run(g, 'L' + (g.length % 3));
  createTable(db, t('V', [f('G', 'shortText'), f('Tag', 'shortText')]));   // two tags for some G: a join that fans out
  for (const g of G) { db.prepare('INSERT INTO "V" ("G","Tag") VALUES (?,?)').run(g, 'x' + (g.length % 4)); if (g.length === 1) db.prepare('INSERT INTO "V" ("G","Tag") VALUES (?,?)').run(g, 'y'); }
});
afterEach(() => { session.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const byOffset = (src: ExportSource) => async (offset: number, limit: number) => {
  const { ref, params, sort, filter, where } = src as never as { ref: never; params?: never; sort?: never; filter?: never; where?: string };
  return session.pageSource(ref, { offset, limit, ...(sort ? { sort } : {}), ...(filter ? { filter } : {}), ...(params ? { params } : {}), ...(where !== undefined ? { where } : {}) });
};
for (const chunk of [20000, 1500]) for (const idx of ['none', 'G', 'GN', 'D']) {
  describe('chunk ' + chunk + ', index ' + idx, () => {
    beforeEach(() => { EXPORT_COPY.chunk = chunk; EXPORT_COPY.distinctRows = 0; EXPORT_COPY.groupRows = 0; });
    afterEach(() => { EXPORT_COPY.chunk = 20000; EXPORT_COPY.distinctRows = 900_000; EXPORT_COPY.groupRows = 250_000; EXPORT_COPY.distinctCopy = true; });
    for (const [name, src] of Object.entries(SHAPES)) {
      it(name, async () => {
        EXPORT_COPY.distinctCopy = /Copy/.test(name);
        if (idx === 'G') db.exec('CREATE INDEX ix ON T(G)');
        if (idx === 'GN') db.exec('CREATE INDEX ix ON T(G, N)');
        if (idx === 'D') db.exec('CREATE INDEX ix ON T(D)');
        const { fields } = await session.describeSource(src.ref, src.params);
        const a = path.join(dir, 'a.csv'), b = path.join(dir, 'b.csv');
        await writeTextExport({ fields, spec, path: a, texts: { ...words, info }, page: byOffset(src) });
        const r = await session.exportText(src, spec, b, words);
        expect((r as { ok: boolean }).ok).toBe(true);
        const A = fs.readFileSync(a, 'latin1').split(/\r?\n/), B = fs.readFileSync(b, 'latin1').split(/\r?\n/);
        expect(B.length).toBe(A.length);
        const i = A.findIndex((l, k) => l !== B[k]);
        expect(i < 0 ? 'same' : 'diff at ' + i + ': ' + A[i] + ' <> ' + B[i]).toBe('same');
        expect(B.length).toBeGreaterThan(name === 'q_totalOnly' ? 2 : 10);
      });
    }
  });
}

it('a sorted export of a single table query is read in chunks of keys (no statement runs over the whole table), and a plan that walks an index is not', async () => {
  EXPORT_COPY.chunk = 1500; EXPORT_COPY.distinctRows = 0; EXPORT_COPY.groupRows = 0;
  try {
    const seen: string[] = [];
    const prepare = db.prepare.bind(db);
    (db as unknown as { prepare: (s: string) => unknown }).prepare = (s: string) => { seen.push(s); return prepare(s); };
    const chunks = () => seen.filter((s) => /ORDER BY "bcx_rowid" LIMIT \?/.test(s)).length;
    for (const [src, n] of [[SHAPES.q_ownG!, 8], [SHAPES.q_dsGD!, 8], [SHAPES.t_G!, 0]] as const) {
      seen.length = 0;
      await session.exportText(src, spec, path.join(dir, 'c.csv'), words);
      if (n) expect(chunks()).toBeGreaterThan(0);   // the chunk statement is prepared (10,700 rows, chunks of 1,500)
    }
    db.exec('CREATE INDEX ix ON T(G, N)');   // the query is covered by it: SQLite walks the index
    seen.length = 0;
    await session.exportText(sql('SELECT N, G FROM T ORDER BY G'), spec, path.join(dir, 'c.csv'), words);
    expect(chunks()).toBe(0);
  } finally { EXPORT_COPY.chunk = 20000; EXPORT_COPY.distinctRows = 900_000; EXPORT_COPY.groupRows = 250_000; }
});

// An indexed Short Text is sorted from the stored sort keys (bc_sortkeys) by the datasheet: the export must write the very same order.
describe('stored sort keys (an indexed Short Text)', () => {
  beforeEach(async () => {
    await session.saveTable({ originalName: null, design: t('K', [f('N', 'autoNumber'), f('G', 'shortText', { indexed: 'yesDuplicates' }), f('H', 'shortText')]), mapping: [], allowDataLoss: false });
    await session.insertMany('K', Array.from({ length: ROWS }, (_, i) => ({ G: i % 11 === 0 ? null : G[(i * 7) % G.length]!, H: i % 3 ? 'odd' : 'even' })) as never);
  });
  const K: Record<string, ExportSource> = {
    k_G: { ref: { kind: 'table', name: 'K' }, sort: [{ field: 'G', dir: 'asc' }] } as never,
    k_Gd: { ref: { kind: 'table', name: 'K' }, sort: [{ field: 'G', dir: 'desc' }] } as never,
    k_GH: { ref: { kind: 'table', name: 'K' }, sort: [{ field: 'G', dir: 'asc' }, { field: 'H', dir: 'desc' }] } as never,
    kq_ds: sql('SELECT N, G, H FROM K', { sort: [{ field: 'G', dir: 'asc' }] }),
    kq_own: sql('SELECT N, G, H FROM K ORDER BY G DESC'),
  };
  for (const chunk of [20000, 1500]) for (const [name, src] of Object.entries(K)) {
    it(`${name}, chunk ${chunk}`, async () => {
      EXPORT_COPY.chunk = chunk;
      try {
        const { fields } = await session.describeSource(src.ref, src.params);
        const a = path.join(dir, 'a.csv'), b = path.join(dir, 'b.csv');
        await writeTextExport({ fields, spec, path: a, texts: { ...words, info }, page: byOffset(src) });
        await session.exportText(src, spec, b, words);
        const A = fs.readFileSync(a, 'latin1').split(/\r?\n/), B = fs.readFileSync(b, 'latin1').split(/\r?\n/);
        expect(B.length).toBe(A.length);
        const i = A.findIndex((l, k) => l !== B[k]);
        expect(i < 0 ? 'same' : 'diff at ' + i + ': ' + A[i] + ' <> ' + B[i]).toBe('same');
        expect(B.length).toBeGreaterThan(10);
      } finally { EXPORT_COPY.chunk = 20000; }
    });
  }
});

it('the shapes chunked do not run over the whole table in one statement; the others keep the one statement they had', async () => {
  EXPORT_COPY.chunk = 1500; EXPORT_COPY.distinctRows = 0; EXPORT_COPY.groupRows = 0; EXPORT_COPY.distinctCopy = false;
  try {
    const seen: string[] = [];
    let runs = 0;
    const prepare = db.prepare.bind(db);
    (db as unknown as { prepare: (s: string) => unknown }).prepare = (s: string) => {
      seen.push(s);
      const st = prepare(s);
      if (/^INSERT INTO temp\."bcx_export\d+" SELECT .*("bcx_drv"|ORDER BY "bcx_rowid" LIMIT \?$)/s.test(s)) { const run = st.run.bind(st); st.run = ((...a: never[]) => { runs++; return run(...a); }) as typeof st.run; }   // the rows (staged) or the keys (chunked) before the sort, one range of the first table a run
      return st;
    };
    const whole = () => seen.filter((s) => /^INSERT INTO temp\."bcx_export\d+" SELECT/.test(s) && /row_number\(\) OVER \(\)/.test(s) && !/FROM temp\./.test(s)).length;   // the sort over the query itself
    for (const name of ['q_join', 'q_joinOwn', 'q_leftJoin', 'q_fanOut', 'q_fanOutOwn', 'q_joinTop', 'q_joinTopDs', 'q_topTies', 'q_topPercent', 'q_top', 'q_topDs', 'q_ownExprDs', 'q_ownExprMix', 'q_ownExpr', 'q_distinctDs', 'q_distinctOwn', 'q_distinctPlain', 'q_distinctTop', 'q_distinctFilter', 'q_calc']) {
      seen.length = 0; runs = 0;
      await session.exportText(SHAPES[name]!, spec, path.join(dir, 'c.csv'), words);
      expect(runs, name).toBeGreaterThan(5);   // 10,700 rows, chunks of 1,500: seven runs
      expect(whole(), name).toBe(0);
    }
    // totals and a DISTINCT through the copy: the copy is filled in chunks, and the one statement over the whole table is gone (the snapshot reads the copy)
    let copies = 0;
    (db as unknown as { prepare: (s: string) => unknown }).prepare = (s: string) => {
      seen.push(s);
      const st = prepare(s);
      if (/^INSERT INTO temp\."bcx_copy\d+"/.test(s)) { const run = st.run.bind(st); st.run = ((...a: never[]) => { copies++; return run(...a); }) as never; }
      return st;
    };
    for (const name of ['q_groupDs', 'q_groupOwn', 'q_groupNone', 'q_groupHaving', 'q_groupFn', 'q_totalOnly', 'q_groupFilter', 'q_distinctCopy', 'q_distinctCopyOwn']) {
      seen.length = 0; copies = 0;
      EXPORT_COPY.distinctCopy = /Copy/.test(name);
      await session.exportText(SHAPES[name]!, spec, path.join(dir, 'c.csv'), words);
      EXPORT_COPY.distinctCopy = true;
      expect(copies, name).toBeGreaterThan(5);
      expect(seen.filter((s) => /^INSERT INTO temp\."bcx_snapshot\d+"/.test(s) && /FROM "T"/.test(s)).length, name).toBe(0);
    }
    for (const name of ['q_rightJoin']) {
      seen.length = 0; runs = 0;
      await session.exportText(SHAPES[name]!, spec, path.join(dir, 'c.csv'), words);
      expect(runs, name).toBe(0);
    }
  } finally { EXPORT_COPY.chunk = 20000; EXPORT_COPY.distinctRows = 900_000; EXPORT_COPY.groupRows = 250_000; }
});

describe('what the staged and copied reads leave behind, and where they stop', () => {
  const leftovers = (): string[] => (db.prepare("SELECT name FROM temp.sqlite_master WHERE name LIKE 'bcx_export%' OR name LIKE 'bcx_copy%'").all() as { name: string }[]).map((r) => r.name);
  const small = () => { EXPORT_COPY.chunk = 1500; EXPORT_COPY.distinctRows = 0; EXPORT_COPY.groupRows = 0; };
  const normal = () => { EXPORT_COPY.chunk = 20000; EXPORT_COPY.distinctRows = 900_000; EXPORT_COPY.groupRows = 250_000; EXPORT_COPY.distinctCopy = true; };
  afterEach(normal);
  /** The export of `src` and the datasheet's pages for it, as text. */
  const both = async (src: ExportSource): Promise<{ A: string; B: string }> => {
    const { fields } = await session.describeSource(src.ref, src.params);
    const a = path.join(dir, 'a.csv'), b = path.join(dir, 'b.csv');
    await writeTextExport({ fields, spec, path: a, texts: { ...words, info }, page: byOffset(src) });
    await session.exportText(src, spec, b, words);
    return { A: fs.readFileSync(a, 'latin1'), B: fs.readFileSync(b, 'latin1') };
  };
  const spy = (re: RegExp, then?: () => void): { runs: () => number } => {
    let n = 0;
    const prepare = db.prepare.bind(db);
    (db as unknown as { prepare: (s: string) => unknown }).prepare = (s: string) => {
      const st = prepare(s);
      if (re.test(s)) { const run = st.run.bind(st); st.run = ((...a: never[]) => { n++; then?.(); return run(...a); }) as never; }
      return st;
    };
    return { runs: () => n };
  };
  const STAGED = /^INSERT INTO temp\."bcx_export\d+" SELECT .*"bcx_drv"/s, COPIED = /^INSERT INTO temp\."bcx_copy\d+"/;

  it('leaves no bcx_export or bcx_copy table after an export, after a stop and after an error', async () => {
    small();
    for (const name of ['q_join', 'q_groupOwn', 'q_distinctCopy', 'q_distinctOwn']) {
      EXPORT_COPY.distinctCopy = /Copy/.test(name);
      const { A, B } = await both(SHAPES[name]!);
      expect(B, name).toBe(A);
      expect(leftovers(), name + ' done').toEqual([]);
      await expect(session.exportText(SHAPES[name]!, spec, path.join(dir, 'c.csv'), words, async (done) => { if (done > 0) throw new Error('stop'); })).rejects.toThrow();
      expect(leftovers(), name + ' stopped').toEqual([]);
      let seen = 0;
      spy(STAGED, () => { if (++seen > 2) throw new Error('boom'); });
      spy(COPIED, () => { if (++seen > 2) throw new Error('boom'); });
      await expect(session.exportText(SHAPES[name]!, spec, path.join(dir, 'c.csv'), words)).rejects.toThrow();
      delete (db as unknown as { prepare?: unknown }).prepare;
      expect(leftovers(), name + ' failed').toEqual([]);
    }
  });

  it('reads sparse rowids (every third record and a big block deleted) as the datasheet does', async () => {
    db.exec('DELETE FROM "T" WHERE "N" % 3 = 0 OR ("N" > 2000 AND "N" < 5200)');
    small();
    for (const name of ['q_join', 'q_leftJoin', 'q_ownExprDs', 'q_groupOwn', 'q_groupDs', 'q_totalOnly', 'q_distinctCopy']) {
      EXPORT_COPY.distinctCopy = /Copy/.test(name);
      const { A, B } = await both(SHAPES[name]!);
      expect(B, name).toBe(A);
    }
  });

  it('keeps Currency, Decimal and Date/Time values and their order, sorted and grouped', async () => {
    createTable(db, t('W', [f('K', 'shortText'), f('C', 'currency'), f('Dc', 'number', { numberSize: 'decimal', precision: 10, scale: 2 }), f('Dt', 'dateTime')]));
    db.exec('BEGIN');
    const ins = db.prepare('INSERT INTO "W" ("K","C","Dc","Dt") VALUES (?,?,?,?)');
    for (let i = 0; i < 6000; i++) ins.run(G[(i * 5) % G.length]!, (i % 97) * 1.25 - 20, Math.round((i % 89) / 7 * 100) / 100, i % 7 ? '2024-02-' + String(1 + (i % 27)).padStart(2, '0') + ' 0' + (i % 9) + ':30:00' : null);
    db.exec('COMMIT');
    small();
    const shapes: ExportSource[] = [
      sql('SELECT K, C, Dc, Dt FROM W', { sort: [{ field: 'C', dir: 'desc' }] }),
      sql('SELECT K, C, Dc, Dt FROM W', { sort: [{ field: 'Dt', dir: 'asc' }, { field: 'Dc', dir: 'desc' }] }),
      sql('SELECT W.K, W.C, U.Label FROM W INNER JOIN U ON W.K = U.G', { sort: [{ field: 'C', dir: 'asc' }] }),
      sql('SELECT Dt, Sum(C) AS S, Sum(Dc) AS SD, Count(*) AS Cnt FROM W GROUP BY Dt', { sort: [{ field: 'S', dir: 'desc' }] }),
      sql('SELECT K, Avg(C) AS A, Max(Dt) AS Last FROM W GROUP BY K ORDER BY Avg(C) DESC'),
    ];
    for (const [i, s] of shapes.entries()) { const { A, B } = await both(s); expect(B, 'shape ' + i).toBe(A); expect(B.split(/\r?\n/).length).toBeGreaterThan(5); }
  });

  it('refuses the copy of a table with a COLLATE NOCASE column and still writes the datasheet\'s rows', async () => {
    createTable(db, t('Z', [f('G', 'shortText'), f('N', 'number')]));
    const old = (db.prepare("SELECT sql FROM sqlite_master WHERE name = 'Z'").get() as { sql: string }).sql;
    db.exec('DROP TABLE "Z"');
    const withCollate = old.replace(/("G" [A-Z]+)/, '$1 COLLATE NOCASE');
    expect(withCollate).not.toBe(old);
    db.exec(withCollate);
    db.exec('BEGIN');
    for (let i = 0; i < 6000; i++) db.prepare('INSERT INTO "Z" ("G","N") VALUES (?,?)').run(G[(i * 3) % G.length]!, i);
    db.exec('COMMIT');
    small();
    const c = spy(COPIED);
    const { A, B } = await both(sql('SELECT G, Count(*) AS Cnt, Sum(N) AS S FROM Z GROUP BY G', { sort: [{ field: 'S', dir: 'desc' }] }));
    expect(B).toBe(A);
    expect(c.runs()).toBe(0);
  });

  it('falls back to the one statement when the temp storage is full, with the same rows', async () => {
    small();
    for (const [name, re] of [['q_join', STAGED], ['q_groupOwn', COPIED]] as const) {
      const full = Object.assign(new Error('database or disk is full'), { errcode: 13 });
      let n = 0;
      const prepare = db.prepare.bind(db);
      (db as unknown as { prepare: (s: string) => unknown }).prepare = (s: string) => {
        const st = prepare(s);
        if (re.test(s)) { const run = st.run.bind(st); st.run = ((...a: never[]) => { if (++n > 2) throw full; return run(...a); }) as never; }
        return st;
      };
      const { A, B } = await both(SHAPES[name]!);
      delete (db as unknown as { prepare?: unknown }).prepare;
      expect(n, name).toBeGreaterThan(2);
      expect(B, name).toBe(A);
      expect(leftovers(), name).toEqual([]);
    }
  });

  it('stages an export whose filter is judged in JavaScript', async () => {
    small();
    const src = sql('SELECT T.N, T.G, U.Label FROM T INNER JOIN U ON T.G = U.G', { sort: [{ field: 'G', dir: 'asc' }], filter: [{ field: 'G', criteria: '>="b"' }] });
    const c = spy(STAGED);
    const { A, B } = await both(src);
    expect(B).toBe(A);
    expect(B.split(/\r?\n/).length).toBeGreaterThan(10);
    expect(c.runs()).toBeGreaterThan(0);
  });
});
