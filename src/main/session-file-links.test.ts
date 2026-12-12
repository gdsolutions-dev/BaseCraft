import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createBaseFile } from './db/file-format';
import type { RiskProbe } from './db/location-risk';
import { linkRows } from './links/store';
import { createTable } from './db/schema';
import { f, t } from '../shared/test-fixtures';
import { ReadOnlyError, Session } from './session';
import { MAX_EXCEL_BYTES } from '../shared/exchange';
import { defaultSpec, type ImportField, type ImportSpec } from '../shared/import-text';
import { localeInfo } from '../shared/locale-format';
import { writeXlsx } from '../../tests/e2e/fixtures/xlsx-fixture';
import { createDispatcher } from './db-host/host';
import type { HostReply } from './db-host/protocol';

let dir: string;
let fe: string;
let s: Session;
const opened: Session[] = [];
const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:\\Users\\x', windowsDriveType: () => 3 };
const open = (p: string) => { const x = Session.open(p, { appVersion: '0.0.0', region: 'fr-FR', probe, lockDeps: { now: () => 0 }, sessionId: 'a' }); opened.push(x); return x; };
const fld = (name: string, type: ImportField['type']): ImportField => ({ name, type, indexed: 'no', skip: false });
const fields = [fld('id', 'longInteger'), fld('nom', 'shortText')];
const spec = (o: Partial<ImportSpec> = {}): ImportSpec => ({ ...defaultSpec(localeInfo('fr-FR')), delimiter: ';', hasHeader: true, encoding: 'utf-8', fields, ...o });
const put = (n: string, data: string | Buffer) => { const p = join(dir, n); fs.writeFileSync(p, data); return p; };
const names = async (name: string) => (await s.page(name, { offset: 0, limit: 50 })).rows.map((r) => r.values[1]);
const rowOf = (name: string) => linkRows((s as unknown as { conn(): import('node:sqlite').DatabaseSync }).conn()).find((l) => l.name === name)!;

beforeEach(() => {
  dir = fs.realpathSync.native(fs.mkdtempSync(join(os.tmpdir(), 'bcfile-')));
  fe = join(dir, 'front.basecraft');
  createBaseFile(fe, '0.0.0');
  s = open(fe);
});
afterEach(() => {
  for (const x of opened.splice(0)) x.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('linked text files', () => {
  it('links, reads, read-only', async () => {
    const p = put('Prix.csv', 'id;nom\r\n1;Café\r\n2;Thé');
    expect(s.linkTextFile(p, spec(), 'Prix', ['id', 'nom'])).toEqual({ ok: true });
    expect(s.listTables().find((t) => t.name === 'Prix')!.link).toMatchObject({ kind: 'text' });
    expect(await names('Prix')).toEqual(['Café', 'Thé']);
    expect((await s.describeSource({ kind: 'table', name: 'Prix' } as never)).updatable).toBe(false);
    await expect(s.insert('Prix', { nom: 'X' })).rejects.toThrow(ReadOnlyError);
    await expect(s.update('Prix', 1, { nom: 'X' })).rejects.toThrow(ReadOnlyError);
    await expect(s.delete('Prix', [1])).rejects.toThrow(ReadOnlyError);
    expect(fs.readFileSync(p, 'utf8')).toBe('id;nom\r\n1;Café\r\n2;Thé'); // never written
  });
  it('a domain function reads a linked text file, as a query does', async () => {
    const p = put('Prix.csv', ['id;nom', '1;Café', '2;Thé'].join(String.fromCharCode(13, 10)));
    expect(s.linkTextFile(p, spec(), 'Prix', ['id', 'nom'])).toEqual({ ok: true });
    expect((await s.domain({ fn: 'DLookup', expr: 'nom', domain: 'Prix', criteria: 'id=2' })).value).toEqual({ t: 'str', v: 'Thé' });
    expect((await s.domain({ fn: 'DCount', expr: '*', domain: '[Prix]', criteria: null })).value).toEqual({ t: 'num', v: 2 });
    expect((await s.domain({ fn: 'DSum', expr: 'id', domain: 'Prix', criteria: null })).value).toMatchObject({ t: 'num', v: 3 });
  });
  it('auto encoding is resolved and stored', () => {
    const p = put('l.csv', Buffer.from('id;nom\r\n1;Th\xe9', 'latin1'));
    s.linkTextFile(p, spec({ encoding: 'auto' }), 'L', null);
    const row = rowOf('L');
    expect(row.file && 'text' in row.file ? row.file.text.spec.encoding : 'auto').not.toBe('auto');
    expect(row.remote).toBe('l.csv');
  });
  it('the encoding left on auto is stored as the one found', () => {
    s.linkTextFile(put('l.csv', Buffer.from('id;nom\r\n1;Th\xe9', 'latin1')), spec({ encoding: 'auto' }), 'L', null);
    const r = rowOf('L');
    expect(r.file && 'text' in r.file ? r.file.text.spec.encoding : null).toBe('windows-1252');
  });
  it('a link whose stored settings are damaged is broken, the base still opens', async () => {
    const p = put('Prix.csv', 'id;nom\r\n1;A');
    s.linkTextFile(p, spec(), 'Prix', ['id', 'nom']);
    const db = (s as unknown as { conn(): import('node:sqlite').DatabaseSync }).conn();
    const good = JSON.parse((db.prepare('SELECT props FROM bc_links').get() as { props: string }).props);
    s.close();
    opened.length = 0;
    for (const bad of [{ ...good.spec, encoding: 'klingon' }, { ...good.spec, delimiter: 'abc' }, { ...good.spec, fields: 'x' }, { ...good.spec, hasHeader: 3 },
      { ...good.spec, breaks: [3, 2] }, { ...good.spec, fields: Array.from({ length: 5000 }, () => good.spec.fields[0]) }, 7, null, [], {}]) {
      const w = new (await import('node:sqlite')).DatabaseSync(fe);
      w.prepare('UPDATE bc_links SET props = ?').run(JSON.stringify({ ...good, spec: bad }));
      w.close();
      const x = open(fe);
      expect(x.listTables().some((t) => t.name === 'Prix')).toBe(true);
      expect(x.listLinks()[0]!.state).toBe('cannotOpen');
      await expect(x.page('Prix', { offset: 0, limit: 5 })).rejects.toThrow(/cannotOpen|linkUnavailable/);
      x.close();
      opened.length = 0;
    }
  });
  it('keeps the column widths and the layout of the link in the front-end, never in the file', async () => {
    const p = put('Prix.csv', 'id;nom\r\n1;A');
    s.linkTextFile(p, spec(), 'Prix', ['id', 'nom']);
    s.saveColumnWidths('Prix', { nom: 2400, id: 0 });
    s.saveSheetLayout('Prix', { frozen: ['nom'], order: ['nom', 'id'] });
    s.saveColumnWidths('prix', { NOM: 3000 });
    s.close();
    opened.length = 0;
    const d = open(fe).tableDesign('Prix');
    expect(d.fields.map((x) => [x.name, x.props.columnWidth])).toEqual([['id', 0], ['nom', 3000]]);
    expect(d.extra?.sheetLayout).toEqual({ frozen: ['nom'], order: ['nom', 'id'] });
    expect(fs.readFileSync(p, 'utf8')).toBe('id;nom\r\n1;A');
  });
  it('name taken, file too large', () => {
    const p = put('a.csv', 'id;nom\r\n1;A');
    s.linkTextFile(p, spec(), 'Prix', null);
    expect(s.linkTextFile(p, spec(), 'prix', null)).toEqual({ ok: false, reason: 'nameExists', names: ['prix'] });
    const big = join(dir, 'big.csv');
    fs.closeSync(fs.openSync(big, 'w'));
    fs.truncateSync(big, MAX_EXCEL_BYTES + 1);
    expect(() => s.linkTextFile(big, spec(), 'Big', null)).toThrow('bc:fileTooLarge');
    expect(s.listLinks().map((l) => l.name)).toEqual(['Prix']);
  });
  it('relink to another text file; refused for a database', async () => {
    s.linkTextFile(put('a.csv', 'id;nom\r\n1;A'), spec(), 'T', ['id', 'nom']);
    const b = put('b.csv', 'id;nom\r\n1;B');
    expect(await s.relink(['T'], b)).toEqual({ ok: true });
    expect(await names('T')).toEqual(['B']);
    expect(rowOf('T').remote).toBe('b.csv');
    const other = join(dir, 'other.basecraft');
    createBaseFile(other, '0.0.0');
    expect(await s.relink(['T'], other)).toMatchObject({ ok: false, reason: 'unsupportedKind' });
  });
  it('converts to a local table', async () => {
    s.linkTextFile(put('a.csv', 'id;nom\r\n1;A\r\n2;B'), spec(), 'T', ['id', 'nom']);
    expect(s.convertLink('T')).toEqual({ ok: true });
    expect(s.listTables().find((t) => t.name === 'T')!.link).toBeUndefined();
    expect(await names('T')).toEqual(['A', 'B']);
  });
});

describe('stored settings of a link read from a base file', () => {
  const sql = (q: string, ...args: (string | number)[]) => { const w = new DatabaseSync(fe); try { return w.prepare(q).all(...args); } finally { w.close(); } };
  const reopen = () => { s.close(); opened.length = 0; s = open(fe); return s; };
  /** The stored props rewritten with the session closed, then the base opened again. */
  const rewrite = (q: string, ...args: (string | number)[]) => { s.close(); opened.length = 0; sql(q, ...args); s = open(fe); return s; };
  const state = (x: Session) => x.listLinks()[0]!.state;
  it('a text link whose columns do not match its fields is unreadable', () => {
    s.linkTextFile(put('Prix.csv', 'id;nom\r\n1;A'), spec(), 'Prix', ['id', 'nom']);
    const good = JSON.parse((sql('SELECT props FROM bc_links')[0] as { props: string }).props);
    for (const columns of [['id'], ['id', 'nom', 'x'], ['id', 5], 'id', ['id', 'x'.repeat(300)]]) {
      expect(state(rewrite('UPDATE bc_links SET props = ?', JSON.stringify({ ...good, columns }))), JSON.stringify(columns)).toBe('cannotOpen');
    }
  });
  it('an Excel link with malformed fields or columns is unreadable, the base opens', async () => {
    const p = join(dir, 'b.xlsx');
    await writeXlsx(p, [{ name: 'Feuil', rows: [['id', 'nom'], [1, 'A']] }]);
    await s.linkExcelSheet(p, 'Feuil', true, fields, 'X', ['id', 'nom']);
    const good = JSON.parse((sql('SELECT props FROM bc_links')[0] as { props: string }).props);
    const seen: string[] = [];
    for (const bad of [{ fields: 'x' }, { fields: [{ name: 1 }] }, { fields: fields.slice(0, 1) }, { hasHeader: 'yes' }, { columns: ['id'] }, { fields: Array.from({ length: 5000 }, () => fields[0]) }]) {
      const x = rewrite('UPDATE bc_links SET props = ?', JSON.stringify({ ...good, ...bad }));
      await x.freshenFileLinks();
      expect(x.listTables().some((t) => t.name === 'X'), JSON.stringify(bad).slice(0, 40)).toBe(true);
      seen.push(state(x));
    }
    expect(seen).toEqual(Array(6).fill('missingTable')); // no table is built for a link whose stored settings are damaged
  });
  it('a stored path that is no regular file or no absolute path is cannotOpen, a missing one still says the file is missing', async () => {
    s.linkTextFile(put('Prix.csv', 'id;nom\r\n1;A'), spec(), 'Prix', ['id', 'nom']);
    const cases: [string, string][] = [[join(dir, 'gone.csv'), 'missingFile'], ['', 'missingFile'], ['package.json', 'cannotOpen'], ['./package.json', 'cannotOpen']]; // relative: exists from the working folder
    for (const [path, want] of cases) {
      const x = rewrite('UPDATE bc_sources SET props = ?', JSON.stringify({ path }));
      expect(state(x), path).toBe(want);
      if (want === 'cannotOpen') await expect(x.page('Prix', { offset: 0, limit: 5 }), path).rejects.toThrow(/cannotOpen|linkUnavailable/);
    }
  });
  it('an Excel source whose stored path is not absolute is not rebuilt', async () => {
    const p = join(dir, 'b.xlsx');
    await writeXlsx(p, [{ name: 'Feuil', rows: [['id', 'nom'], [1, 'A']] }]);
    await s.linkExcelSheet(p, 'Feuil', true, fields, 'X', ['id', 'nom']);
    const x = rewrite('UPDATE bc_sources SET props = ?', JSON.stringify({ path: 'b.xlsx' }));
    const was = process.cwd();
    process.chdir(dir); // the relative path now exists, and is a workbook
    try {
      expect((x as unknown as { links: { staleExcel(): unknown[] } }).links.staleExcel()).toEqual([]);
      await x.freshenFileLinks();
      expect(state(x)).toBe('cannotOpen');
    } finally { process.chdir(was); }
  });
  it('a damaged stored datasheet look is read as far as it can be, never throws', () => {
    s.linkTextFile(put('Prix.csv', 'id;nom\r\n1;A'), spec(), 'Prix', ['id', 'nom']);
    const good = JSON.parse((sql('SELECT props FROM bc_links')[0] as { props: string }).props);
    const d = rewrite('UPDATE bc_links SET props = ?', JSON.stringify({ ...good, sheet: { widths: { id: 99999999, nom: 'x', '': 5, ok: 1.5, a: -1 }, layout: 'x' } })).tableDesign('Prix');
    expect(d.fields.map((f) => f.props.columnWidth)).toEqual([undefined, undefined]);
    for (const sheet of [7, null, [], { widths: [], layout: [] }]) {
      expect(() => rewrite('UPDATE bc_links SET props = ?', JSON.stringify({ ...good, sheet })).tableDesign('Prix')).not.toThrow();
    }
  });
  it('a layout or width naming a column the file no longer has is ignored, and gone at the next save', () => {
    s.linkTextFile(put('Prix.csv', 'id;nom\r\n1;A'), spec(), 'Prix', ['id', 'nom']);
    const good = JSON.parse((sql('SELECT props FROM bc_links')[0] as { props: string }).props);
    const x = rewrite('UPDATE bc_links SET props = ?', JSON.stringify({ ...good, sheet: { widths: { id: 1500, vieux: 2000 }, layout: { frozen: ['vieux', 'nom'], order: ['vieux', 'id'], aligns: { vieux: 'left', id: 'right' } } } }));
    const d = x.tableDesign('Prix');
    expect(d.fields.map((f) => f.props.columnWidth)).toEqual([1500, undefined]);
    expect(d.extra?.sheetLayout).toEqual({ frozen: ['nom'], order: ['id'], aligns: { id: 'right' } });
    x.saveColumnWidths('Prix', { nom: 900 });
    expect(JSON.parse((sql('SELECT props FROM bc_links')[0] as { props: string }).props).sheet.widths).toEqual({ id: 1500, nom: 900 });
  });
  it('a layout the user never saved leaves the linked file\'s own layout; a saved one replaces it', () => {
    s.linkTextFile(put('Prix.csv', 'id;nom\r\n1;A'), spec(), 'Prix', ['id', 'nom']);
    s.saveColumnWidths('Prix', { id: 1200 });
    expect(reopen().tableDesign('Prix').extra?.sheetLayout).toBeUndefined();
    s.saveSheetLayout('Prix', { frozen: ['id'] });
    s.saveSheetLayout('Prix', {});
    expect(reopen().tableDesign('Prix').extra?.sheetLayout).toBeUndefined();
    expect(JSON.parse((sql('SELECT props FROM bc_links')[0] as { props: string }).props).sheet).toEqual({ widths: { id: 1200 }, layout: {} });
  });
});

describe('linked Excel sheets', () => {
  const book = (p: string, rows: (string | number)[][], sheet = 'Feuil') => writeXlsx(p, [{ name: sheet, rows: [['id', 'nom'], ...rows] }]);
  it('reads, follows the file, Refresh Link rebuilds', async () => {
    const p = join(dir, 'b.xlsx');
    await book(p, [[1, 'A']]);
    expect(await s.linkExcelSheet(p, 'Feuil', true, fields, 'X', ['id', 'nom'])).toEqual({ ok: true });
    expect(await names('X')).toEqual(['A']);
    await expect(s.insert('X', { nom: 'Z' })).rejects.toThrow(ReadOnlyError);
    await book(p, [[1, 'A'], [2, 'B']]);
    fs.utimesSync(p, new Date(), new Date(Date.now() + 5000));
    await s.freshenFileLinks();
    expect(await names('X')).toEqual(['A', 'B']);
    expect((await s.refreshLinks(['X']))[0]!.state).toBe('ok'); // not cannotOpen: rebuilt before the state is read
    expect(await names('X')).toEqual(['A', 'B']);
  });
  it('file deleted: missingFile; back: read again', async () => {
    const p = join(dir, 'b.xlsx');
    await book(p, [[1, 'A']]);
    await s.linkExcelSheet(p, 'Feuil', true, fields, 'X', ['id', 'nom']);
    const keep = fs.readFileSync(p);
    fs.rmSync(p);
    await s.freshenFileLinks();
    expect(s.listLinks()[0]!.state).toBe('missingFile');
    fs.writeFileSync(p, keep);
    await s.freshenFileLinks();
    expect(await names('X')).toEqual(['A']);
  });
  it('relink to another workbook that holds the sheet', async () => {
    const p = join(dir, 'b.xlsx');
    await book(p, [[1, 'A']]);
    await s.linkExcelSheet(p, 'Feuil', true, fields, 'X', ['id', 'nom']);
    const q = join(dir, 'c.xlsx');
    await book(q, [[1, 'C'], [2, 'D']]);
    expect(await s.relink(['X'], q)).toEqual({ ok: true });
    await s.freshenFileLinks();
    expect(await names('X')).toEqual(['C', 'D']);
    expect(rowOf('X').remote).toBe('Feuil');
    expect(s.listLinks()[0]!.state).toBe('ok');
  });
  it('a failing link stores nothing', async () => {
    await expect(s.linkExcelSheet(put('b.xlsx', 'not a workbook'), 'Feuil', true, fields, 'X', null)).rejects.toThrow('bc:linkUnavailable');
    expect(s.listLinks()).toEqual([]);
    expect(linkRows((s as unknown as { conn(): import('node:sqlite').DatabaseSync }).conn())).toEqual([]);
  });
  it('keeps the column widths of a sheet link', async () => {
    const p = join(dir, 'b.xlsx');
    await book(p, [[1, 'A']]);
    await s.linkExcelSheet(p, 'Feuil', true, fields, 'X', ['id', 'nom']);
    s.saveColumnWidths('X', { id: 1500 });
    s.close();
    opened.length = 0;
    const r = open(fe);
    await r.freshenFileLinks();
    expect(r.tableDesign('X').fields[0]!.props.columnWidth).toBe(1500);
  });
  it('relink refused when a sheet is missing or the target is no workbook', async () => {
    const p = join(dir, 'b.xlsx');
    await book(p, [[1, 'A']]);
    await s.linkExcelSheet(p, 'Feuil', true, fields, 'X', ['id', 'nom']);
    const q = join(dir, 'c.xlsx');
    await book(q, [[1, 'A']], 'Autre');
    expect(await s.relink(['X'], q)).toEqual({ ok: false, reason: 'missingTables', names: ['X'] });
    expect(await s.relink(['X'], put('t.csv', 'id;nom'))).toMatchObject({ ok: false, reason: 'unsupportedKind' });
  });
});

describe('host', () => {
  it('freshens before a request, never for open, and never throws', async () => {
    const calls: string[] = [];
    const target = { state: 1, freshenFileLinks: async () => { calls.push('f'); throw new Error('x'); }, ping: () => { calls.push('ping'); return 7; }, close: () => { calls.push('close'); } };
    const out: HostReply[] = [];
    const d = createDispatcher(() => { calls.push('open'); return target; }, (m) => out.push(m as HostReply), new Set(['ping', 'close']));
    await d({ id: 1, method: 'open', args: [{}] } as never);
    await d({ id: 2, method: 'ping', args: [] } as never);
    expect(calls).toEqual(['open', 'f', 'ping']);
    expect(out[1]).toMatchObject({ ok: true, value: 7 });
    await d({ id: 3, method: 'close', args: [] } as never);
    expect(calls).toEqual(['open', 'f', 'ping', 'close']);
  });
});

describe('an UPDATE through a join with a linked file as the child', () => {
  it('adds up every row of the child, as over local tables', async () => {
    const db = (s as unknown as { conn(): import('node:sqlite').DatabaseSync }).conn();
    createTable(db, t('Customers', [f('ID', 'number', { numberSize: 'longInteger', primaryKey: true }), f('Total', 'number', { numberSize: 'double' })]));
    db.exec('INSERT INTO Customers VALUES (1,0),(2,0),(3,0)');
    const o = [fld('cid', 'longInteger'), fld('amount', 'longInteger')];
    expect(s.linkTextFile(put('Orders.csv', ['cid;amount', '1;120', '1;30', '2;80', '1;5'].join(String.fromCharCode(13, 10))), spec({ fields: o }), 'Orders', ['cid', 'amount'])).toEqual({ ok: true });
    s.setContentEnabled(s.activeContent().fingerprint, true);
    const r = await s.runAction({ kind: 'sql', sql: 'UPDATE Customers INNER JOIN Orders ON Customers.ID = Orders.cid SET Customers.Total = Nz(Customers.Total,0) + Nz(Orders.amount,0)' }, {}, { skipFailures: false, replaceTable: false });
    expect(r).toEqual({ ok: true, count: 4 });
    expect(db.prepare('SELECT Total FROM Customers ORDER BY ID').all().map((x) => Object.values(x)[0])).toEqual([155, 80, 0]);
  });
});
