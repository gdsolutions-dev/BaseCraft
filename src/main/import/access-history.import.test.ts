// The Append Only history read from the Access file: `historyOf` over a double of the hidden table, and importAccess writing bc_history
// from the versions it gives (reader doubles, as access-multivalue.import.test.ts).
import { describe, expect, it, vi } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import type MDBReader from 'mdb-reader';
import type { AccessExport, ExportField, ExportTable } from '../../shared/access-export';
import { localeInfo } from '../../shared/locale-format';
import { registerFunctions, SYSTEM_DDL } from '../db/file-format';
import { calculatedTable, type ComplexColumn, type SpecialColumns } from '../links/access-columns';
import * as columnsModule from '../links/access-columns';
import * as historyModule from '../links/access-history';
import { importAccess } from './access-import';
import { mergeAppendOnly } from './access-structure';

vi.mock('../links/access-columns', async (orig) => { const m = await orig<typeof import('../links/access-columns')>(); return { ...m, editedTable: vi.fn(m.editedTable) }; });
vi.mock('../links/access-history', async (orig) => { const m = await orig<typeof import('../links/access-history')>(); return { ...m, historyOf: vi.fn(m.historyOf) }; });

const GUID = 'F5F8918F-0A3F-4DA9-AE71-184EE5012880';
const HIST = `VersionHistory_${GUID}`;
const memoryBase = () => { const db = new DatabaseSync(':memory:'); registerFunctions(db); for (const ddl of SYSTEM_DDL) db.exec(ddl); return db; };
const at = (s: string) => new Date(`${s.replace(' ', 'T')}Z`);   // mdb-reader gives the wall-clock time as UTC
const col = (name: string, type: string, autoLong = false) => ({ name, type, size: 4, autoLong });
const flatDouble = (rows: Record<string, unknown>[], fields = ['Notes']) => ({
  getColumns: () => [col(`Modified_${GUID}`, 'datetime'), ...fields.map((f) => col(f, 'memo')), col('Id', 'long', true), col(`_${HIST}`, 'long')],
  getData: () => rows.map((r) => ({ ...r })),
});
const C: ComplexColumn = { flatPage: 5, kind: 'history' };

describe('historyOf', () => {
  it('groups by foreign key, orders by the AutoNumber, keeps Modified as local time', () => {
    vi.mocked(columnsModule.editedTable).mockReturnValue(flatDouble([
      { Id: 3, [`_${HIST}`]: 1, [`Modified_${GUID}`]: at('2026-12-12 13:36:42'), Notes: 'second' },
      { Id: 1, [`_${HIST}`]: 1, [`Modified_${GUID}`]: at('2026-12-12 13:36:40'), Notes: 'first' },
      { Id: 2, [`_${HIST}`]: 2, [`Modified_${GUID}`]: at('2026-12-12 09:05:00'), Notes: 'other' },
    ]) as never);
    const h = historyModule.historyOf({} as never, C);
    expect([...h.keys()]).toEqual([1, 2]);
    expect(h.get(1)).toEqual([
      { fk: 1, order: 1, at: '2026-12-12 13:36:40', values: { Notes: 'first' } },
      { fk: 1, order: 3, at: '2026-12-12 13:36:42', values: { Notes: 'second' } },
    ]);
    expect(h.get(2)![0]!.at).toBe('2026-12-12 09:05:00');
  });

  it('a two-field table splits the versions per field; a Null column is no version, an empty text is a version', () => {
    vi.mocked(columnsModule.editedTable).mockReturnValue(flatDouble([
      { Id: 1, [`_${HIST}`]: 1, [`Modified_${GUID}`]: at('2026-01-01 10:00:00'), A: 'a1', B: null },
      { Id: 2, [`_${HIST}`]: 1, [`Modified_${GUID}`]: at('2026-01-01 10:00:01'), A: null, B: 'b1' },
      { Id: 3, [`_${HIST}`]: 1, [`Modified_${GUID}`]: at('2026-01-01 10:00:02'), A: '', B: null },
    ], ['A', 'B']) as never);
    expect(historyModule.historyOf({} as never, C).get(1)!.map((r) => r.values)).toEqual([{ A: 'a1', B: null }, { A: null, B: 'b1' }, { A: '', B: null }]);
  });
});

describe('historyOf, an empty version as a real file stores it', () => {
  it('a lone NUL is the empty text', () => {
    vi.mocked(columnsModule.editedTable).mockReturnValue(flatDouble([
      { Id: 1, [`_${HIST}`]: 1, [`Modified_${GUID}`]: at('2026-01-01 10:00:00'), Notes: '\u0000' },
    ]) as never);
    expect(historyModule.historyOf({} as never, C).get(1)![0]!.values).toEqual({ Notes: '' });
  });
  it('a text holding a NUL is kept as it is', () => {
    vi.mocked(columnsModule.editedTable).mockReturnValue(flatDouble([
      { Id: 1, [`_${HIST}`]: 1, [`Modified_${GUID}`]: at('2026-01-01 10:00:00'), Notes: 'a\u0000b' },
    ]) as never);
    expect(historyModule.historyOf({} as never, C).get(1)![0]!.values).toEqual({ Notes: 'a\u0000b' });
  });
});

// ---- importAccess ------------------------------------------------------------------------------------------------------------------------
const text = (name: string) => ({ ...col(name, 'text'), size: 100 });
interface Tbl { columns: object[]; rows: Record<string, unknown>[] }
function double(tables: Record<string, Tbl>) {
  const made = new Map<string, ReturnType<typeof calculatedTable>>();
  return { getTable: (n: string) => {
    if (n === 'MSysRelationships') return { name: n, rowCount: 0, getColumns: () => [], getData: () => [] };
    const t = tables[n]!;
    if (!made.has(n)) {
      const raw = { name: n, rowCount: t.rows.length, getColumns: () => t.columns, getData: (o: { rowOffset?: number; rowLimit?: number } = {}) => t.rows.slice(o.rowOffset ?? 0, (o.rowOffset ?? 0) + (o.rowLimit ?? 1e9)).map((r) => ({ ...r })) };
      const complex = new Map<string, ComplexColumn>(t.columns.some((c) => (c as { name: string }).name === HIST) ? [[HIST.toLowerCase(), C]] : []);
      const special: SpecialColumns = { calculated: new Map(), extended: new Set(), hyperlink: new Set(), complex, ole: new Set() };
      made.set(n, calculatedTable(raw as never, raw as never, new Map(), { format: undefined }, special));
    }
    return made.get(n)!;
  } } as unknown as MDBReader;
}
const flatRows = (rows: [number, number, string, Record<string, string | null>][]) => new Map<number, historyModule.HistoryRow[]>(
  [...new Set(rows.map((r) => r[0]))].map((fk) => [fk, rows.filter((r) => r[0] === fk).map(([f, order, when, values]) => ({ fk: f, order, at: when, values }))]));
const notes: Tbl = {
  columns: [col('Id', 'long', true), text('Name'), col('Notes', 'memo'), col(HIST, 'complex')],
  rows: [{ Id: 1, Name: 'one', Notes: 'second', [HIST]: 10 }, { Id: 2, Name: 'two', Notes: null, [HIST]: 11 }],
};
const exportFor = (table: string, key: string | null, props: Record<string, boolean | number>) => ({ tables: [{ name: table, description: '', validationRule: '', validationText: '', indexes: key ? [{ name: 'PrimaryKey', primary: true, unique: true, foreign: false, fields: [{ name: key, desc: false }] }] : [],
  fields: [{ name: 'Notes', required: false, allowZeroLength: true, defaultValue: '', validationRule: '', validationText: '', props } as unknown as ExportField] }] as unknown as ExportTable[] }) as unknown as AccessExport;
const run = (front: DatabaseSync, r: MDBReader, o: { structure?: AccessExport; fileProps?: ExportTable[] } = {}) =>
  importAccess({ front, r, jet3: false, source: 'Ventes.accdb', tables: [{ remote: 'T', name: 'T' }], linked: [], info: localeInfo('fr-FR'), tick: async () => {}, stopped: () => false, structure: o.structure, fileProps: o.fileProps });
const history = (db: DatabaseSync) => db.prepare('SELECT tbl, fld, k, at, v FROM bc_history ORDER BY id').all().map((r) => ({ ...r }));
const versions = flatRows([
  [10, 1, '2026-12-12 13:36:40', { Notes: 'first' }], [10, 2, '2026-12-12 13:36:42', { Notes: 'second' }],
  [11, 3, '2026-12-12 14:00:00', { Notes: '' }], [99, 4, '2026-12-12 15:00:00', { Notes: 'orphan' }],   // 99: a deleted record
]);

describe('importAccess and the Append Only history', () => {
  it('writes bc_history, with the dates of the file, for fields whose LvProp AppendOnly is true only; flat rows of a deleted record are ignored', async () => {
    vi.mocked(historyModule.historyOf).mockReturnValue(versions);
    const front = memoryBase();
    const res = await run(front, double({ T: notes }), { structure: exportFor('T', 'Id', { AppendOnly: true }) });
    expect(res.ok).toBe(true);
    expect(history(front)).toEqual([
      { tbl: 'T', fld: 'Notes', k: '[1]', at: '2026-12-12 13:36:40', v: 'first' },
      { tbl: 'T', fld: 'Notes', k: '[1]', at: '2026-12-12 13:36:42', v: 'second' },
      { tbl: 'T', fld: 'Notes', k: '[2]', at: '2026-12-12 14:00:00', v: '' },
    ]);
    const off = memoryBase();
    await run(off, double({ T: notes }), { structure: exportFor('T', 'Id', { AppendOnly: false }) });
    expect(off.prepare(`SELECT name FROM sqlite_master WHERE name = 'bc_history'`).all()).toEqual([]);
  });

  it('a keyless Access table gets an ID and its history is keyed by it', async () => {
    vi.mocked(historyModule.historyOf).mockReturnValue(versions);
    const front = memoryBase();
    const t: Tbl = { columns: [text('Name'), col('Notes', 'memo'), col(HIST, 'complex')], rows: [{ Name: 'x', Notes: 'b', [HIST]: 10 }, { Name: 'x', Notes: 'c', [HIST]: 11 }] };
    const res = await run(front, double({ T: t }), { structure: exportFor('T', null, { AppendOnly: 1 }) });
    expect(res.ok && res.report.lines).toContainEqual({ code: 'keyAdded', object: 'T', part: 'ID' });
    expect(history(front).map((h) => [h.k, h.v])).toEqual([['[1]', 'first'], ['[1]', 'second'], ['[2]', '']]);
  });

  it('the import report has no VersionHistory_ skipped-column line', async () => {
    vi.mocked(historyModule.historyOf).mockReturnValue(versions);
    const res = await run(memoryBase(), double({ T: notes }), { structure: exportFor('T', 'Id', { AppendOnly: true }) });
    expect(res.ok && res.report.lines.some((l) => l.code === 'fieldSkipped')).toBe(false);
  });

  it('a table the export does not list, or no export at all: the properties of the file keep Append Only, so the history is imported', async () => {
    vi.mocked(historyModule.historyOf).mockReturnValue(versions);
    const fileProps = exportFor('T', 'Id', { AppendOnly: true }).tables;
    const none = memoryBase();
    await run(none, double({ T: notes }), { fileProps });
    expect(history(none)).toHaveLength(3);
    const absent = memoryBase();
    await run(absent, double({ T: notes }), { structure: exportFor('Other', 'Id', {}), fileProps });
    expect(history(absent)).toHaveLength(3);
    const off = memoryBase();
    await run(off, double({ T: notes }), { fileProps: exportFor('T', 'Id', { AppendOnly: false }).tables });
    expect(off.prepare(`SELECT name FROM sqlite_master WHERE name = 'bc_history'`).all()).toEqual([]);
  });

  it('an export without AppendOnly plus a readable file: the file says true, the history is imported', async () => {
    vi.mocked(historyModule.historyOf).mockReturnValue(versions);
    const fromAccess = exportFor('T', 'Id', {});   // an export that does not list the property
    mergeAppendOnly(fromAccess.tables, exportFor('T', 'Id', { AppendOnly: true }).tables);
    expect(fromAccess.tables[0]!.fields[0]!.props.AppendOnly).toBe(true);
    const front = memoryBase();
    await run(front, double({ T: notes }), { structure: fromAccess });
    expect(history(front)).toHaveLength(3);
    const kept = exportFor('T', 'Id', { AppendOnly: true });   // the file never turns a true export off
    mergeAppendOnly(kept.tables, exportFor('T', 'Id', { AppendOnly: false }).tables);
    expect(kept.tables[0]!.fields[0]!.props.AppendOnly).toBe(true);
  });
});
