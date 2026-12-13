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
});
afterEach(() => { session.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const byOffset = (src: ExportSource) => async (offset: number, limit: number) => {
  const { ref, params, sort, filter, where } = src as never as { ref: never; params?: never; sort?: never; filter?: never; where?: string };
  return session.pageSource(ref, { offset, limit, ...(sort ? { sort } : {}), ...(filter ? { filter } : {}), ...(params ? { params } : {}), ...(where !== undefined ? { where } : {}) });
};
for (const chunk of [20000, 1500]) for (const idx of ['none', 'G', 'GN', 'D']) {
  describe('chunk ' + chunk + ', index ' + idx, () => {
    beforeEach(() => { EXPORT_COPY.chunk = chunk; });
    afterEach(() => { EXPORT_COPY.chunk = 20000; });
    for (const [name, src] of Object.entries(SHAPES)) {
      it(name, async () => {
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
        expect(B.length).toBeGreaterThan(100);
      });
    }
  });
}

it('a sorted export of a single table query is read in chunks of keys (no statement runs over the whole table), and a plan that walks an index is not', async () => {
  EXPORT_COPY.chunk = 1500;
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
  } finally { EXPORT_COPY.chunk = 20000; }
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
        expect(B.length).toBeGreaterThan(100);
      } finally { EXPORT_COPY.chunk = 20000; }
    });
  }
});
