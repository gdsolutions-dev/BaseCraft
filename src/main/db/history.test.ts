import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createBaseFile, openBaseFile } from './file-format';
import { createTable, dropTable, renameTable, setDataMacros, tableDesign } from './schema';
import { alterTable } from './alter';
import { copyRows, deleteRows, insertRow, updateRow } from './write-layer';
import { fastImport } from '../import/text-import-fast';
import type { ImportSpec } from '../../shared/import-text';
import type { FieldMapping } from '../../shared/api';
import { rollbackScriptTransaction } from './tx';
import { saveRelation } from './relations';
import { carryHistory, clock, countHistory, hasHistory, keyText, purgeOrphanHistory, readVersions, repairHistory } from './history';
import { f, t } from '../../shared/test-fixtures';
import { localeInfo } from '../../shared/locale-format';
import type { FieldType } from '../../shared/field-types';
import type { MacroDef, MacroItem } from '../../shared/macro/model';

let dir: string;
let db: DatabaseSync;
const fr = localeInfo('fr-FR');
const N = () => tableDesign(db, 'N');
const hist = (k = '[1]', table = 'N') => readVersions(db, table, 'Note', k).map((x) => x.v);
const def = (...items: MacroItem[]): MacroDef => ({ formatVersion: '1.0', items });
const when = (cond: string, ...items: MacroItem[]): MacroItem => ({ k: 'if', branches: [{ cond, items }] });
const act = (action: string, args: Record<string, string> = {}, items?: MacroItem[]): MacroItem => ({ k: 'action', action, args, ...(items && { items }) });

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bchist-'));
  const p = path.join(dir, 'h.basecraft');
  createBaseFile(p, '0.0.0');
  db = openBaseFile(p, 'write', '0.0.0').db;
  createTable(db, t('N', [f('ID', 'autoNumber'), f('Note', 'longText', { appendOnly: true }), f('Other', 'longText')]));
});
afterEach(() => { try { db.close(); } catch { /* closed */ } fs.rmSync(dir, { recursive: true, force: true }); });

describe('bc_history appends', () => {
  it('no version, no table', async () => {
    await insertRow(db, N(), { Other: 'x' }, fr);
    expect(hasHistory(db)).toBe(false);
    expect(hist()).toEqual([]);
  });
  it('insert: value and empty text give one version, no value none', async () => {
    await insertRow(db, N(), { Note: 'a' }, fr); await insertRow(db, N(), { Note: '' }, fr); await insertRow(db, N(), { Other: 'x' }, fr);
    expect(hist('[1]')).toEqual(['a']); expect(hist('[2]')).toEqual(['']); expect(hist('[3]')).toEqual([]);
    expect(hasHistory(db)).toBe(true);
  });
  it('update: same value adds a version (D1), other column none, Null stored as empty', async () => {
    await insertRow(db, N(), { Note: 'a' }, fr);
    await updateRow(db, N(), 1, { Note: 'a' }, fr); await updateRow(db, N(), 1, { Other: 'z' }, fr); await updateRow(db, N(), 1, { Note: null }, fr);
    expect(hist()).toEqual(['a', 'a', '']);
  });
  it('versions of the same second keep their order and carry the clock', async () => {
    await insertRow(db, N(), { Note: 'a' }, fr);
    const fixed = () => new Date(2026, 11, 12, 9, 5, 7);
    await updateRow(db, N(), 1, { Note: 'b' }, fr, fixed); await updateRow(db, N(), 1, { Note: 'c' }, fr, fixed);
    const v = readVersions(db, 'N', 'Note', '[1]');
    expect(v.map((x) => x.v)).toEqual(['a', 'b', 'c']);
    expect(v.slice(1).map((x) => x.at)).toEqual(['2026-12-12 09:05:07', '2026-12-12 09:05:07']);
    expect(clock(new Date(2026, 0, 2, 3, 4, 5))).toBe('2026-01-02 03:04:05');
  });
  it('a refused write leaves no version', async () => {
    createTable(db, t('C', [f('Code', 'shortText', { primaryKey: true }), f('Note', 'longText', { appendOnly: true })]));
    const C = () => tableDesign(db, 'C');
    await insertRow(db, C(), { Code: 'a', Note: '1' }, fr); await insertRow(db, C(), { Code: 'b', Note: '2' }, fr);
    expect(await insertRow(db, C(), { Code: 'a', Note: 'dup' }, fr)).toMatchObject({ ok: false });
    expect(await updateRow(db, C(), 2, { Code: 'a', Note: 'dup2' }, fr)).toMatchObject({ ok: false });
    expect(hist('["a"]', 'C')).toEqual(['1']); expect(hist('["b"]', 'C')).toEqual(['2']);
  });
  it('Before Change result is what is recorded; After Update EditRecord adds its own', async () => {
    expect(setDataMacros(db, 'N', { events: { beforeChange: def(act('SetField', { Name: 'Note', Value: '[Note] & "!"' })) } })).toBe(true);
    await insertRow(db, N(), { Note: 'a' }, fr);
    expect(hist()).toEqual(['a!']);
    expect(setDataMacros(db, 'N', { events: { afterUpdate: def(when('[Note] <> "m"', act('LookUpRecord', { TableName: 'N', WhereCondition: '[ID]=1' }, [act('EditRecord', {}, [act('SetField', { Name: 'Note', Value: '"m"' })])]))) } })).toBe(true);
    await updateRow(db, N(), 1, { Note: 'b' }, fr);
    expect(hist()).toEqual(['a!', 'b', 'm']);
  });
  it('key change re-keys the versions', async () => {
    createTable(db, t('C', [f('Code', 'shortText', { primaryKey: true }), f('Note', 'longText', { appendOnly: true })]));
    const C = () => tableDesign(db, 'C');
    await insertRow(db, C(), { Code: 'a', Note: '1' }, fr);
    await updateRow(db, C(), 1, { Code: 'z' }, fr);
    expect(hist('["z"]', 'C')).toEqual(['1']); expect(hist('["a"]', 'C')).toEqual([]);
    await updateRow(db, C(), 1, { Code: 'y', Note: '2' }, fr);
    expect(hist('["y"]', 'C')).toEqual(['1', '2']);
  });
});

describe('cascade and rollback', () => {
  const rel = { name: 'PC', parentTable: 'P', parentFields: ['Code'], childTable: 'C', childFields: ['Ref'], enforce: true, cascadeUpdate: true, cascadeDelete: false, joinType: 1 as const };
  it('a Cascade Update child whose key follows keeps its versions', async () => {
    createTable(db, t('P', [f('Code', 'shortText', { primaryKey: true })]));
    createTable(db, t('C', [f('Ref', 'shortText', { primaryKey: true }), f('Note', 'longText', { appendOnly: true })]));
    await insertRow(db, tableDesign(db, 'P'), { Code: 'a' }, fr); await insertRow(db, tableDesign(db, 'C'), { Ref: 'a', Note: '1' }, fr);
    expect(saveRelation(db, rel, null, fr)).toMatchObject({ ok: true });
    await updateRow(db, tableDesign(db, 'P'), 1, { Code: 'b' }, fr);
    expect(hist('["b"]', 'C')).toEqual(['1']); expect(hist('["a"]', 'C')).toEqual([]);
  });
  it('a rowid-alias child (1:1, its key is the foreign key) keeps its versions', async () => {
    createTable(db, t('P', [f('Code', 'number', { primaryKey: true })]));
    createTable(db, t('C', [f('Ref', 'number', { primaryKey: true }), f('Note', 'longText', { appendOnly: true })]));
    await insertRow(db, tableDesign(db, 'P'), { Code: 1 }, fr); await insertRow(db, tableDesign(db, 'C'), { Ref: 1, Note: '1' }, fr);
    expect(saveRelation(db, rel, null, fr)).toMatchObject({ ok: true });
    await updateRow(db, tableDesign(db, 'P'), 1, { Code: 5 }, fr);
    expect(hist('[5]', 'C')).toEqual(['1']); expect(hist('[1]', 'C')).toEqual([]);
  });
  it('a write a validation rule refuses leaves no version, on insert and on update', async () => {
    createTable(db, t('V', [f('ID', 'autoNumber'), f('Note', 'longText', { appendOnly: true }), f('Qty', 'number', { validationRule: '>0' })]));
    const V = () => tableDesign(db, 'V');
    expect(await insertRow(db, V(), { Note: 'x', Qty: -1 }, fr)).toMatchObject({ ok: false });
    expect(countHistory(db, 'V', 'Note')).toBe(0);
    expect(await insertRow(db, V(), { Note: 'a', Qty: 1 }, fr)).toMatchObject({ ok: true });
    expect(await updateRow(db, V(), 1, { Note: 'b', Qty: -1 }, fr)).toMatchObject({ ok: false });
    expect(hist('[1]', 'V')).toEqual(['a']);
  });
  it('a write a foreign key refuses leaves no version, on insert and on update', async () => {
    createTable(db, t('P', [f('Code', 'number', { primaryKey: true })]));
    createTable(db, t('C', [f('ID', 'autoNumber'), f('Ref', 'number'), f('Note', 'longText', { appendOnly: true })]));
    expect(saveRelation(db, { ...rel, childFields: ['Ref'], cascadeUpdate: false }, null, fr)).toMatchObject({ ok: true });
    await insertRow(db, tableDesign(db, 'P'), { Code: 1 }, fr);
    expect(await insertRow(db, tableDesign(db, 'C'), { Ref: 9, Note: 'x' }, fr)).toMatchObject({ ok: false });
    expect(countHistory(db, 'C', 'Note')).toBe(0);
    expect(await insertRow(db, tableDesign(db, 'C'), { Ref: 1, Note: 'a' }, fr)).toMatchObject({ ok: true });
    expect(await updateRow(db, tableDesign(db, 'C'), 1, { Ref: 9, Note: 'b' }, fr)).toMatchObject({ ok: false });
    expect(hist('[1]', 'C')).toEqual(['a']);
  });
  it('a table created in a rolled-back transaction does not stay remembered', async () => {
    db.exec('BEGIN');
    await insertRow(db, N(), { Note: 'a' }, fr);   // creates bc_history inside the transaction
    expect(hasHistory(db)).toBe(true);
    rollbackScriptTransaction(db);
    expect(hasHistory(db)).toBe(false);
    await insertRow(db, N(), { Note: 'b' }, fr);
    await updateRow(db, N(), 1, { Note: 'c' }, fr);
    expect(hist()).toEqual(['b', 'c']);
  });
});

describe('keyText', () => {
  it.each([
    ['text key', 'shortText', 'AB', '["AB"]'], ['empty text key', 'shortText', '', '[""]'],
    ['real key', 'number', 2.5, '[2.5]'], ['date key', 'dateTime', '2026-12-12', '["2026-12-12"]'],
  ])('%s', (_n, type, v, k) => { expect(keyText(t('K', [f('C', type as FieldType, { primaryKey: true })]), { C: v })).toBe(k); });
  it('composite key follows design order', () => {
    expect(keyText(t('K', [f('A', 'shortText', { primaryKey: true }), f('B', 'number', { primaryKey: true })]), { B: 1, A: 'x' })).toBe('["x",1]');
  });
});

describe('life cycle', () => {
  const same = (...n: string[]): FieldMapping[] => n.map((x) => ({ name: x, sourceName: x }));
  const alt = (name: string, d: ReturnType<typeof t>, mapping: FieldMapping[]) => alterTable(db, name, d, mapping, { allowDataLoss: true, info: fr });
  const nDesign = (note: Parameters<typeof f>[2] = { appendOnly: true }) => t('N', [f('ID', 'autoNumber'), f('Note', 'longText', note), f('Other', 'longText')]);
  const rel = { name: 'PC', parentTable: 'P', parentFields: ['Code'], childTable: 'C', childFields: ['Ref'], enforce: true, cascadeUpdate: false, cascadeDelete: true, joinType: 1 as const };

  it('delete removes the versions of the row and of a CASCADE child', async () => {
    createTable(db, t('P', [f('Code', 'shortText', { primaryKey: true }), f('Note', 'longText', { appendOnly: true })]));
    createTable(db, t('C', [f('Ref', 'shortText', { primaryKey: true }), f('Note', 'longText', { appendOnly: true })]));
    const P = () => tableDesign(db, 'P'), C = () => tableDesign(db, 'C');
    await insertRow(db, P(), { Code: 'a', Note: 'p1' }, fr); await insertRow(db, P(), { Code: 'b', Note: 'p2' }, fr);
    await insertRow(db, C(), { Ref: 'a', Note: 'c1' }, fr); await insertRow(db, C(), { Ref: 'b', Note: 'c2' }, fr);
    expect(saveRelation(db, rel, null, fr)).toMatchObject({ ok: true });
    expect(deleteRows(db, 'P', [1])).toMatchObject({ ok: true, count: 1 });
    expect(hist('["a"]', 'P')).toEqual([]); expect(hist('["a"]', 'C')).toEqual([]);
    expect(hist('["b"]', 'P')).toEqual(['p2']); expect(hist('["b"]', 'C')).toEqual(['c2']);
  });
  it('table rename and field rename keep the history', async () => {
    await insertRow(db, N(), { Note: 'a' }, fr); await updateRow(db, N(), 1, { Note: 'b' }, fr);
    renameTable(db, 'N', 'M');
    expect(readVersions(db, 'M', 'Note', '[1]').map((x) => x.v)).toEqual(['a', 'b']);
    expect(readVersions(db, 'N', 'Note', '[1]')).toEqual([]);
    expect(await alt('M', t('M', [f('ID', 'autoNumber'), f('Memo', 'longText', { appendOnly: true }), f('Other', 'longText')]), [{ name: 'ID', sourceName: 'ID' }, { name: 'Memo', sourceName: 'Note' }, { name: 'Other', sourceName: 'Other' }])).toMatchObject({ ok: true });
    expect(readVersions(db, 'M', 'Memo', '[1]').map((x) => x.v)).toEqual(['a', 'b']);
    expect(countHistory(db, 'M', 'Note')).toBe(0);
  });
  it('a swap of two field names does not merge their histories', async () => {
    createTable(db, t('S', [f('ID', 'autoNumber'), f('A', 'longText', { appendOnly: true }), f('B', 'longText', { appendOnly: true })]));
    await insertRow(db, tableDesign(db, 'S'), { A: 'a', B: 'b' }, fr);
    expect(await alt('S', t('S', [f('ID', 'autoNumber'), f('A', 'longText', { appendOnly: true }), f('B', 'longText', { appendOnly: true })]), [{ name: 'ID', sourceName: 'ID' }, { name: 'A', sourceName: 'B' }, { name: 'B', sourceName: 'A' }])).toMatchObject({ ok: true });
    expect(readVersions(db, 'S', 'A', '[1]').map((x) => x.v)).toEqual(['b']); expect(readVersions(db, 'S', 'B', '[1]').map((x) => x.v)).toEqual(['a']);
  });
  it('Append Only off keeps versions and records none; on again continues (Review Focus 3)', async () => {
    await insertRow(db, N(), { Note: 'a' }, fr);
    expect(await alt('N', nDesign({}), same('ID', 'Note', 'Other'))).toMatchObject({ ok: true });
    await updateRow(db, N(), 1, { Note: 'b' }, fr);
    expect(hist()).toEqual(['a']);
    expect(await alt('N', nDesign(), same('ID', 'Note', 'Other'))).toMatchObject({ ok: true });
    await updateRow(db, N(), 1, { Note: 'c' }, fr);
    expect(hist()).toEqual(['a', 'c']);
  });
  it('dropping the field or retyping it away from longText deletes its versions; dropTable deletes the table\'s', async () => {
    await insertRow(db, N(), { Note: 'a' }, fr);
    createTable(db, t('Q', [f('ID', 'autoNumber'), f('Note', 'longText', { appendOnly: true })]));
    await insertRow(db, tableDesign(db, 'Q'), { Note: 'q' }, fr);
    createTable(db, t('R', [f('ID', 'autoNumber'), f('Note', 'longText', { appendOnly: true })]));
    await insertRow(db, tableDesign(db, 'R'), { Note: 'r' }, fr);
    expect(countHistory(db, 'N', 'Note')).toBe(1);
    expect(await alt('N', t('N', [f('ID', 'autoNumber'), f('Other', 'longText')]), same('ID', 'Other'))).toMatchObject({ ok: true });
    expect(countHistory(db, 'N', 'Note')).toBe(0);
    expect(await alt('Q', t('Q', [f('ID', 'autoNumber'), f('Note', 'shortText')]), same('ID', 'Note'))).toMatchObject({ ok: true });
    expect(countHistory(db, 'Q', 'Note')).toBe(0);
    expect(dropTable(db, 'R')).toMatchObject({ ok: true });
    expect(countHistory(db, 'R', 'Note')).toBe(0);
  });
  it('key definition change keeps the history reachable (Review Focus 2)', async () => {
    createTable(db, t('K', [f('ID', 'autoNumber'), f('Code', 'shortText'), f('Note', 'longText', { appendOnly: true })]));
    const K = () => tableDesign(db, 'K');
    await insertRow(db, K(), { Code: 'a', Note: 'a1' }, fr); await insertRow(db, K(), { Code: 'b', Note: 'b1' }, fr); await updateRow(db, K(), 1, { Note: 'a2' }, fr);
    const next = t('K', [f('ID', 'number'), f('Code', 'shortText', { primaryKey: true }), f('Note', 'longText', { appendOnly: true })]);
    expect(await alt('K', next, same('ID', 'Code', 'Note'))).toMatchObject({ ok: true });
    expect(hist('["a"]', 'K')).toEqual(['a1', 'a2']); expect(hist('["b"]', 'K')).toEqual(['b1']); expect(hist('[1]', 'K')).toEqual([]);
    purgeOrphanHistory(db);
    expect(countHistory(db, 'K', 'Note')).toBe(3);
  });
  it('copyRows copies the versions to the new table, structure-only copy none', async () => {
    await insertRow(db, N(), { Note: 'a' }, fr); await updateRow(db, N(), 1, { Note: 'b' }, fr);
    createTable(db, t('N2', [f('ID', 'autoNumber'), f('Note', 'longText', { appendOnly: true }), f('Other', 'longText')]));
    createTable(db, t('N3', [f('ID', 'autoNumber'), f('Note', 'longText', { appendOnly: true }), f('Other', 'longText')]));
    copyRows(db, N(), 'N2');
    expect(readVersions(db, 'N2', 'Note', '[1]').map((x) => x.v)).toEqual(['a', 'b']);
    expect(countHistory(db, 'N3', 'Note')).toBe(0); expect(hist()).toEqual(['a', 'b']);
  });
  it('fastImport declines a table with Append Only fields', () => {
    expect(fastImport(db, N(), ['Note', 'Other'], {} as ImportSpec, false, fr)).toBeNull();
  });
  it('purgeOrphanHistory removes the versions of a row deleted by raw SQL, and nothing when a table cannot be read', async () => {
    await insertRow(db, N(), { Note: 'a' }, fr); await insertRow(db, N(), { Note: 'b' }, fr);
    db.exec('DELETE FROM N WHERE ID = 1');
    purgeOrphanHistory(db);
    expect(hist('[1]')).toEqual([]); expect(hist('[2]')).toEqual(['b']);
    db.exec(`INSERT INTO bc_history (tbl, fld, k, at, v) VALUES ('Gone', 'Note', '[9]', '2026-01-01 00:00:00', 'x'), ('N', 'Nope', '[9]', '2026-01-01 00:00:00', 'y')`);
    purgeOrphanHistory(db);
    expect(countHistory(db, 'Gone', 'Note')).toBe(1); expect(countHistory(db, 'N', 'Nope')).toBe(1); expect(hist('[2]')).toEqual(['b']);
  });
});

describe('repairHistory (D10)', () => {
  const T = '2026-12-12 10:00:00';
  it('a row edited by raw SQL after its versions gets exactly one repair version; an unchanged row none', async () => {
    await insertRow(db, N(), { Note: 'a' }, fr); await insertRow(db, N(), { Note: 'b' }, fr);
    db.exec(`UPDATE N SET Note = 'raw' WHERE ID = 1`);
    expect(repairHistory(db, [N()], T)).toBe(1);
    expect(readVersions(db, 'N', 'Note', '[1]')).toMatchObject([{ v: 'a' }, { v: 'raw', at: T }]);
    expect(hist('[2]')).toEqual(['b']);
    expect(repairHistory(db, [N()], T)).toBe(0);
  });
  it('Null reads as empty; a row without versions is left alone', async () => {
    await insertRow(db, N(), { Note: '' }, fr); await insertRow(db, N(), { Other: 'x' }, fr);
    db.exec(`UPDATE N SET Note = NULL WHERE ID = 1; UPDATE N SET Note = 'late' WHERE ID = 2`);
    expect(repairHistory(db, [N()], T)).toBe(0);
    expect(hist('[1]')).toEqual(['']); expect(hist('[2]')).toEqual([]);
  });
  it('does nothing without bc_history', () => {
    expect(repairHistory(db, [N()], T)).toBe(0);
    expect(hasHistory(db)).toBe(false);
  });
});

describe('rowids that change in an alteration, and purge of a field turned off', () => {
  const W = (name = 'W') => createTable(db, t(name, [f('ID', 'autoNumber'), f('Num', 'number', { numberSize: name === 'W3' ? 'double' : 'longInteger' }), f('Note', 'longText', { appendOnly: true })]));
  const toAuto = (name: string) => alterTable(db, name, t(name, [f('Num', 'autoNumber'), f('Note', 'longText', { appendOnly: true })]), [{ name: 'Num', sourceName: 'Num' }, { name: 'Note', sourceName: 'Note' }], { allowDataLoss: true, info: fr });
  const put = async (name: string, rows: [number, string][]) => { for (const [Num, Note] of rows) await insertRow(db, tableDesign(db, name), { Num, Note }, fr); };
  it('an AutoNumber built from an integer field: swapped values keep each row its own versions', async () => {
    W(); await put('W', [[2, 'a1'], [1, 'b1']]);
    expect(await toAuto('W')).toMatchObject({ ok: true });
    expect(hist('[2]', 'W')).toEqual(['a1']); expect(hist('[1]', 'W')).toEqual(['b1']);
  });
  it('a partial overlap of old and new keys', async () => {
    W('W2'); await put('W2', [[2, 'a1'], [7, 'b1']]);
    expect(await toAuto('W2')).toMatchObject({ ok: true });
    expect(hist('[2]', 'W2')).toEqual(['a1']); expect(hist('[7]', 'W2')).toEqual(['b1']); expect(hist('[1]', 'W2')).toEqual([]);
  });
  it('a non-integer value gets a fresh number: its versions follow it, not the row that took its old key', async () => {
    W('W3'); await put('W3', [[2, 'b1'], [1.5, 'a1']]);
    expect(await toAuto('W3')).toMatchObject({ ok: true });
    expect(hist('[2]', 'W3')).toEqual(['b1']); expect(hist('[3]', 'W3')).toEqual(['a1']);
  });
  it('Compact never purges the versions of a field turned off, even after the key changed', async () => {
    createTable(db, t('K', [f('ID', 'autoNumber'), f('Code', 'shortText'), f('Note', 'longText', { appendOnly: true })]));
    await insertRow(db, tableDesign(db, 'K'), { Code: 'a', Note: 'a1' }, fr);
    expect(await alterTable(db, 'K', t('K', [f('ID', 'number'), f('Code', 'shortText', { primaryKey: true }), f('Note', 'longText')]), [{ name: 'ID', sourceName: 'ID' }, { name: 'Code', sourceName: 'Code' }, { name: 'Note', sourceName: 'Note' }], { allowDataLoss: true, info: fr })).toMatchObject({ ok: true });
    db.exec('DELETE FROM K');
    purgeOrphanHistory(db);
    expect(countHistory(db, 'K', 'Note')).toBe(1);
  });
});

describe('Append Only turned on over existing rows (D3, measured in Access: no seed)', () => {
  it('the history starts empty, the first edit adds the first version', async () => {
    createTable(db, t('S', [f('ID', 'autoNumber'), f('Note', 'longText')]));
    await insertRow(db, tableDesign(db, 'S'), { Note: 'a' }, fr); await insertRow(db, tableDesign(db, 'S'), {}, fr);
    const map = [{ name: 'ID', sourceName: 'ID' }, { name: 'Note', sourceName: 'Note' }];
    expect(await alterTable(db, 'S', t('S', [f('ID', 'autoNumber'), f('Note', 'longText', { appendOnly: true })]), map, { allowDataLoss: true, info: fr })).toMatchObject({ ok: true });
    expect(hist('[1]', 'S')).toEqual([]); expect(hist('[2]', 'S')).toEqual([]);
    await updateRow(db, tableDesign(db, 'S'), 1, { Note: 'b' }, fr);
    expect(hist('[1]', 'S')).toEqual(['b']);
  });
});

describe('final review fixes', () => {
  const map = [{ name: 'Code', sourceName: 'Code' }, { name: 'Note', sourceName: 'Note' }];
  const K = (on: boolean) => t('K', [f('Code', 'shortText', { primaryKey: true }), f('Note', 'longText', on ? { appendOnly: true } : {})]);
  const alt = (on: boolean) => alterTable(db, 'K', K(on), map, { allowDataLoss: true, info: fr });
  it('carryHistory without rowids deletes nothing', async () => {
    createTable(db, K(true));
    await insertRow(db, tableDesign(db, 'K'), { Code: 'a', Note: '1' }, fr);
    carryHistory(db, tableDesign(db, 'K'), ['Code', 'Note'], new Map([[1, '["a"]']]));
    expect(hist('["a"]', 'K')).toEqual(['1']);
  });
  it('a key edited while Append Only is off: the versions follow, and survive turning it on and Compact', async () => {
    createTable(db, K(true));
    await insertRow(db, tableDesign(db, 'K'), { Code: 'a', Note: '1' }, fr);
    expect(await alt(false)).toMatchObject({ ok: true });
    await updateRow(db, tableDesign(db, 'K'), 1, { Code: 'z' }, fr);
    expect(await alt(true)).toMatchObject({ ok: true });
    purgeOrphanHistory(db);
    expect(hist('["z"]', 'K')).toEqual(['1']);
    await insertRow(db, tableDesign(db, 'K'), { Code: 'a', Note: 'new' }, fr);
    expect(hist('["a"]', 'K')).toEqual(['new']);
  });
  it('a child with versions of an off field follows a Cascade Update', async () => {
    createTable(db, t('P', [f('Code', 'shortText', { primaryKey: true })]));
    createTable(db, t('C', [f('Ref', 'shortText', { primaryKey: true }), f('Note', 'longText', { appendOnly: true })]));
    await insertRow(db, tableDesign(db, 'P'), { Code: 'a' }, fr); await insertRow(db, tableDesign(db, 'C'), { Ref: 'a', Note: '1' }, fr);
    expect(saveRelation(db, { name: 'PC', parentTable: 'P', parentFields: ['Code'], childTable: 'C', childFields: ['Ref'], enforce: true, cascadeUpdate: true, cascadeDelete: false, joinType: 1 }, null, fr)).toMatchObject({ ok: true });
    expect(await alterTable(db, 'C', t('C', [f('Ref', 'shortText', { primaryKey: true }), f('Note', 'longText')]), [{ name: 'Ref', sourceName: 'Ref' }, { name: 'Note', sourceName: 'Note' }], { allowDataLoss: true, info: fr })).toMatchObject({ ok: true });
    await updateRow(db, tableDesign(db, 'P'), 1, { Code: 'b' }, fr);
    expect(hist('["b"]', 'C')).toEqual(['1']); expect(hist('["a"]', 'C')).toEqual([]);
  });
  it('an update of a table with no cascading child never reads the foreign keys again', async () => {
    createTable(db, K(true));
    await insertRow(db, tableDesign(db, 'K'), { Code: 'a', Note: '1' }, fr);
    const n = () => { const o = db.prepare.bind(db); let c = 0; db.prepare = ((sql: string) => { if (/foreign_key_list/.test(sql)) c++; return o(sql); }) as typeof db.prepare; return () => c; };
    await updateRow(db, tableDesign(db, 'K'), 1, { Note: 'warm' }, fr);   // fills the cache
    const count = n();
    for (let i = 0; i < 5; i++) await updateRow(db, tableDesign(db, 'K'), 1, { Note: String(i) }, fr);
    expect(count()).toBe(0);
  });
  it('the key cache follows the schema: a relation made after a first update is seen', async () => {
    createTable(db, t('P', [f('Code', 'shortText', { primaryKey: true })]));
    createTable(db, t('C', [f('Ref', 'shortText', { primaryKey: true }), f('Note', 'longText', { appendOnly: true })]));
    await insertRow(db, tableDesign(db, 'P'), { Code: 'a' }, fr); await insertRow(db, tableDesign(db, 'C'), { Ref: 'a', Note: '1' }, fr);
    await updateRow(db, tableDesign(db, 'P'), 1, { Code: 'a' }, fr);   // no relation yet
    expect(saveRelation(db, { name: 'PC', parentTable: 'P', parentFields: ['Code'], childTable: 'C', childFields: ['Ref'], enforce: true, cascadeUpdate: true, cascadeDelete: false, joinType: 1 }, null, fr)).toMatchObject({ ok: true });
    await updateRow(db, tableDesign(db, 'P'), 1, { Code: 'b' }, fr);
    expect(hist('["b"]', 'C')).toEqual(['1']);
  });
});
