// The battery's operations: what is slow or fast in an application besides reading a query (saves, bulk writes, imports, exports, reports, Compact).
// BaseCraft only, on a working copy of the base, through the application's own Session. Each takes `reps` runs, the median is kept; `before` is not timed.
import { copyFileSync, existsSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
/** `load`: a module of the version under test (`--also` measures older ones), so nothing here is imported from src. */
export interface OpContext { base: string; dir: string; load(p: string): Promise<Any>; open(file: string): Any; s: Any }
export interface Op { id: string; family: string; origin: string; title: string; reps?: number; before?(x: OpContext, rep: number): Promise<void> | void; run(x: OpContext, rep: number): Promise<unknown> }

const TEXT_SPEC = { delimiter: ',', qualifier: '"', hasHeader: true, encoding: 'utf-8' };
const TEXTS = { yes: 'Yes', no: 'No' };
const out = (x: OpContext, name: string) => { const p = join(x.dir, name); rmSync(p, { force: true }); return p; };
const ok = <T extends { ok: boolean }>(r: T): T => { if (!r.ok) throw new Error(`refused: ${JSON.stringify(r).slice(0, 200)}`); return r; };
const written = (p: string) => { if (!existsSync(p) || !statSync(p).size) throw new Error(`nothing written: ${p}`); };
const exportText = async (x: OpContext, src: object, name: string) => { const p = out(x, name); ok(await x.s.exportText(src, TEXT_SPEC, p, TEXTS)); written(p); };
const action = async (x: OpContext, sql: string) => ok(await x.s.runAction({ kind: 'sql', sql }, {}, { skipFailures: false, replaceTable: true }));
const doc = (i: number) => ({ Code: `NEW-${String(i).padStart(8, '0')}`, Customer: 1 + (i % 10000), DocDate: '2026-05-04', Amount: 12.5, Label: `New label ${i % 500}`, Notes: 'typed by the battery', Done: false });
let serial = 0; // every record written has a code of its own, whatever the repetition

const env = { locale: 'en-US', lang: 'en', now: () => new Date(Date.UTC(2026, 0, 1)), errorText: { error: '#Error', name: '#Name?' } };
const api = (x: OpContext) => ({
  objects: { get: async (_: string, name: string) => ({ name, definition: REPORTS[name] }) },
  sources: { describe: (ref: object) => x.s.describeSource(ref), page: (ref: object, req: object) => x.s.pageSource(ref, req) },
});

const FONT = { FontName: 'Liberation Sans', FontSize: 10, BorderStyle: 'transparent' };
const box = (kind: string, name: string, left: number, width: number, props: object) => ({ kind, name, left, top: 40, width, height: 340, props: { ...FONT, ...props } });
const cols = [['Code', 0, 2400, {}], ['DocDate', 2500, 1400, { Format: 'shortDate' }], ['Label', 4000, 3800, {}], ['Amount', 7900, 1600, { Format: 'currency' }]] as const;
const report = (sql: string, grouping: object[] = []) => ({
  formatVersion: '1.0', recordSource: { kind: 'sql', sql },
  props: { Width: 9600, pageSetup: { orientation: 'portrait', margins: { top: 567, right: 567, bottom: 567, left: 567 } }, ...(grouping.length ? { grouping } : {}) },
  sections: [
    { kind: 'pageHeader', height: 420, props: {}, controls: cols.map(([n, l, w]) => box('label', `lbl${n}`, l, w, { Caption: n })) },
    { kind: 'detail', height: 400, props: {}, controls: cols.map(([n, l, w, p]) => box('textBox', `txt${n}`, l, w, { ControlSource: n, ...p })) },
    ...(grouping.length ? [{ kind: 'groupFooter', groupLevel: 0, height: 420, props: {}, controls: [box('textBox', 'txtSum', 7900, 1600, { ControlSource: '=Sum([Amount])', Format: 'currency' })] }] : []),
    { kind: 'pageFooter', height: 420, props: {}, controls: [box('textBox', 'txtPage', 3000, 3000, { ControlSource: '="Page " & [Page] & " of " & [Pages]' })] },
  ],
});
/** Saved in the base too, so they can be opened by hand. */
export const REPORTS: Record<string, object> = {
  'Documents (200,000 rows)': report('SELECT [Code], [DocDate], [Label], [Amount] FROM [Documents]'),
  'Documents by date (5,000 rows)': report('SELECT [Code], [DocDate], [Label], [Amount] FROM [Documents] WHERE [ID] <= 5000', [{ expression: 'DocDate', order: 'asc', header: false, footer: true, keepTogether: 'no' }]),
};

export const operations: Op[] = [
  { id: 'op-open', family: 'opening', origin: 'classic', title: 'Open the base and show the first page of a table', async run(x) {
    const s = x.open(x.base);
    try { await s.pageSource({ kind: 'table', name: 'Documents' }, { offset: 0, limit: 100, count: false }); } finally { await s.close(); }
  } },
  { id: 'op-insert-1', family: 'save', origin: 'indexed text sort keys, 2026-12-13', title: 'Save one new record', reps: 15, run: async (x) => ok(await x.s.insert('Documents', doc(++serial))) },
  { id: 'op-update-1', family: 'save', origin: 'indexed text sort keys, 2026-12-13', title: 'Change an indexed text of one record', reps: 15, run: async (x, rep) => ok(await x.s.update('Documents', 1000 + rep, { Label: `Changed ${rep}` })) },
  { id: 'op-delete-1', family: 'save', origin: 'classic', title: 'Delete one record', reps: 15, run: async (x, rep) => ok(await x.s.delete('Documents', [3000 + rep])) },
  { id: 'op-insert-1000', family: 'save', origin: 'text import, 2026-12-08', title: 'Paste 1,000 records', async run(x) {
    const r = await x.s.insertMany('Documents', Array.from({ length: 1000 }, () => doc(++serial)));
    if (r.length !== 1000 || r.some((v: { ok: boolean }) => !v.ok)) throw new Error('some records were refused');
  } },
  { id: 'op-filter-values', family: 'datasheet', origin: 'filter by a list of values', title: 'Filter a table on 200 ticked values, page and count',
    run: async (x) => x.s.pageSource({ kind: 'table', name: 'Orders' }, { offset: 0, limit: 100, filter: [{ field: 'Customer', criteria: `In (${Array.from({ length: 200 }, (_, i) => 1 + i * 37).join(', ')})` }] }) },
  { id: 'op-table-last', family: 'datasheet', origin: 'BigTable, 2026-12-12', title: 'Go to the last record of a table', async run(x, rep) {
    await x.s.pageSource({ kind: 'table', name: 'OrderLines' }, { offset: 299_900 - rep, limit: 100, count: false });
  } },
  { id: 'op-table-scroll', family: 'datasheet', origin: 'BigTable, 2026-12-12', title: 'Scroll a wide table: 40 pages down, sorted on a field without index', async run(x) {
    for (let i = 0; i < 40; i++) await x.s.pageSource({ kind: 'table', name: 'Wide' }, { offset: i * 1200, limit: 100, sort: [{ field: 'N02', dir: 'asc' }], count: false });
  } },
  { id: 'op-footer-totals', family: 'form', origin: 'form footer totals, 2026-12-12', title: 'Five totals in a form footer over 300,000 records', run: async (x) => x.s.pageSource({ kind: 'table', name: 'OrderLines' }, { offset: 0, limit: 1,
    aggregates: [{ field: 'Qty', fn: 'sum' }, { field: 'UnitPrice', fn: 'sum' }, { field: 'UnitPrice', fn: 'avg' }, { field: 'Discount', fn: 'max' }, { field: 'ID', fn: 'count' }] }) },
  { id: 'op-dlookup', family: 'form', origin: 'classic', title: '200 DLookup of a form (one a record)', async run(x) {
    for (let i = 1; i <= 200; i++) await x.s.domain({ fn: 'DLookup', expr: '[Name]', domain: 'Customers', criteria: `[ID] = ${i * 41}` });
  } },
  { id: 'op-report-first', family: 'report', origin: 'reports on big tables, 2026-12-12', title: 'First page of a report over 200,000 records', async run(x) {
    const [load, layout, model] = await Promise.all(['renderer/report/load', 'shared/report/layout', 'shared/report/model'].map(x.load));
    const d = REPORTS['Documents (200,000 rows)'], data = await load.loadDocData(api(x), d, undefined, undefined, undefined, 400);
    const r = await layout.layoutReport(model.readReport(d, data.fields), data, env, { head: true });
    if (!r.pages.length) throw new Error('no page');
  } },
  { id: 'op-report-5000', family: 'report', origin: 'reports on big tables, 2026-12-12', title: 'Whole report of 5,000 records with totals by date', async run(x) {
    const load = await x.load('renderer/report/load');
    const r = await load.layoutSavedReport(api(x), 'Documents by date (5,000 rows)', env, async () => null);
    if (r.pages.length < 50) throw new Error(`${r.pages.length} pages`);
  } },
  { id: 'op-export-table', family: 'export', origin: 'BigTable export, 2026-12-08', title: 'Export a table of 300,000 records as text', reps: 1, run: (x) => exportText(x, { ref: { kind: 'table', name: 'OrderLines' } }, 'table.csv') },
  { id: 'op-export-query', family: 'export', origin: 'query export in one pass, 2026-12-12', title: 'Export a query on a join (100,000 records) as text', reps: 1,
    run: (x) => exportText(x, { ref: { kind: 'sql', sql: 'SELECT [O].[ID], [C].[Name], [O].[OrderDate], [O].[Freight] FROM [Orders] AS [O] INNER JOIN [Customers] AS [C] ON [O].[Customer] = [C].[ID]' } }, 'query.csv') },
  { id: 'op-export-sorted', family: 'export', origin: 'sorted exports, 0.9.7', title: 'Export a query sorted on an expression (200,000 records)', reps: 1,
    run: (x) => exportText(x, { ref: { kind: 'sql', sql: 'SELECT [ID], [Code], [Label], [Amount] FROM [Documents] ORDER BY Right([Label], 6), [ID]' } }, 'sorted.csv') },
  { id: 'op-export-excel', family: 'export', origin: 'BigTable export, 2026-12-08', title: 'Export 100,000 records to Excel', reps: 1, run: async (x) => { const p = out(x, 'orders.xlsx'); ok(await x.s.exportExcel({ ref: { kind: 'table', name: 'Orders' } }, p, 'Orders')); written(p); } },
  { id: 'op-import-text', family: 'import', origin: 'text import, 2026-12-08', title: 'Import a text file of 50,000 records into a new table', reps: 1,
    before(x) { writeFileSync(join(x.dir, 'import.csv'), 'Code,Customer,DocDate,Amount,Label\r\n' + Array.from({ length: 50_000 }, (_, i) => `IMP-${String(i).padStart(7, '0')},${1 + (i % 10000)},2026-03-${String(1 + (i % 28)).padStart(2, '0')},${(i % 9973) / 100 + 0.01},Label ${i % 700}`).join('\r\n') + '\r\n'); },
    async run(x) {
      const file = join(x.dir, 'import.csv'), pv = x.s.importPreview(file, null, 'F');
      const texts = { fieldPrefix: 'F', idName: 'ID', errorSuffix: '_Err', errorFields: { error: 'Error', field: 'Field', line: 'Line' }, messages: {}, log: { unclosed: '', truncated: '' } };
      ok(await x.s.importRun(file, { spec: pv.spec, target: { kind: 'new', table: 'Imported', primaryKey: { kind: 'auto' } } }, texts));
    } },
  { id: 'op-update-all', family: 'action query', origin: 'classic', title: 'Update query: one amount in 200,000 records', reps: 1, run: (x) => action(x, 'UPDATE [Documents] SET [Amount] = [Amount] + 1') },
  { id: 'op-update-indexed-text', family: 'action query', origin: 'indexed text sort keys, 2026-12-13', title: 'Update query: an indexed text in 20,000 records', reps: 1, run: (x) => action(x, "UPDATE [Documents] SET [Label] = [Label] & 'x' WHERE [ID] <= 20000") },
  { id: 'op-append', family: 'action query', origin: 'classic', title: 'Append query: 50,000 records', reps: 1, run: (x) => action(x, 'INSERT INTO [OrderLines] ([Order], [Product], [Qty], [UnitPrice], [Discount]) SELECT [Order], [Product], [Qty], [UnitPrice], [Discount] FROM [OrderLines] WHERE [ID] <= 50000') },
  { id: 'op-make-table', family: 'action query', origin: 'classic', title: 'Make-table query: 100,000 records', reps: 1, run: (x) => action(x, 'SELECT [ID], [Customer], [OrderDate], [Freight] INTO [OrdersCopy] FROM [Orders]') },
  { id: 'op-delete-many', family: 'action query', origin: 'classic', title: 'Delete query: 50,000 records', reps: 1, run: (x) => action(x, 'DELETE FROM [OrderLines] WHERE [ID] > 300000') },
  { id: 'op-compact', family: 'maintenance', origin: 'classic', title: 'Compact the base', reps: 1, async run(x) { const r = await x.s.compact(); if (r?.ok === false) throw new Error(`refused: ${JSON.stringify(r).slice(0, 200)}`); } },
];

/** The context of a run: a copy of `base` in `dir`, written by the operations. */
export function openCopy(base: string, dir: string, load: OpContext['load'], open: OpContext['open']): OpContext {
  const copy = join(dir, `operations-${process.pid}.basecraft`);
  copyFileSync(base, copy);
  const s = open(copy);
  s.setContentEnabled(s.activeContent().fingerprint); // as « Enable Content »: action queries wait for it
  return { base, dir, load, open, s };
}
