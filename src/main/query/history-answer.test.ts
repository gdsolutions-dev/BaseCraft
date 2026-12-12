import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { createBaseFile, openBaseFile } from '../db/file-format';
import { createTable, tableDesign } from '../db/schema';
import { alterTable } from '../db/alter';
import { saveObject } from '../db/objects';
import { insertRow, updateRow } from '../db/write-layer';
import { f, t } from '../../shared/test-fixtures';
import { localeInfo } from '../../shared/locale-format';
import { domainAnswer, domainValue } from './domain';
import type { FieldType } from '../../shared/field-types';
import type { Value } from '../../shared/expr/ast';
import type { CellInput } from '../../shared/coerce';

const NB = '\u00a0';
const fr = localeInfo('fr-FR');
let dir: string;
let db: DatabaseSync;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bchans-'));
  const p = path.join(dir, 'h.basecraft');
  createBaseFile(p, '0.0.0');
  db = openBaseFile(p, 'write', '0.0.0').db;
});
afterEach(() => { try { db.close(); } catch { /* closed */ } fs.rmSync(dir, { recursive: true, force: true }); });

const ask = (table: string, column: string, cond: string | null, lang = 'fr'): Value => domainValue(db, { fn: 'ColumnHistory', expr: column, domain: table, criteria: cond, locale: 'fr-FR', lang });
const text = (v: Value): string => (v && v.t === 'str' ? v.v : `<${JSON.stringify(v)}>`);
const err = (fn: () => unknown): string => { try { fn(); } catch (e) { return (e as { code?: string }).code ?? 'error'; } return 'no error'; };
const mk = () => createTable(db, t('T', [f('ID', 'autoNumber'), f('Note', 'longText', { appendOnly: true }), f('Other', 'longText')]));

describe('ColumnHistory over a key of each type (Review Focus 1)', () => {
  it.each<[FieldType, unknown, string]>([['autoNumber', undefined, '[K]=1'], ['shortText', 'A-1', "[K]='A-1'"], ['shortText', '', "[K]=''"], ['number', 2.5, '[K]=2.5'], ['dateTime', '2026-12-12', '[K]=#12/12/2026#']])(
    'key type %s %s', async (type, key, cond) => {
      createTable(db, t('T', [f('K', type, { primaryKey: true, ...(type === 'shortText' ? { allowZeroLength: true } : {}), ...(type === 'number' ? { numberSize: 'double' as const } : {}) }), f('Note', 'longText', { appendOnly: true })]));
      const values: Record<string, CellInput> = { Note: 'x' };
      if (key !== undefined) values.K = key as CellInput;
      expect(await insertRow(db, tableDesign(db, 'T'), values, fr)).toMatchObject({ ok: true });
      expect(text(ask('T', 'Note', cond))).toMatch(/\] x$/);
    });
});

describe('ColumnHistory answers and errors', () => {
  it('the exact bytes, oldest first, CRLF, empty version, rich text stripped', async () => {
    mk();
    await insertRow(db, tableDesign(db, 'T'), { Note: 'a' }, fr);
    await updateRow(db, tableDesign(db, 'T'), 1, { Note: '' }, fr);
    const out = text(ask('T', 'Note', '[ID]=1'));
    const lines = out.split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(new RegExp(`^\\[Version${NB}: \\d\\d/\\d\\d/\\d{4} \\d\\d:\\d\\d:\\d\\d \\] a$`));
    expect(lines[1]).toMatch(/\] $/);
    expect(out.endsWith('\r\n')).toBe(false);
    expect(text(ask('T', 'Note', '[ID]=1', 'en'))).toMatch(/^\[Version: /);
    createTable(db, t('R', [f('ID', 'autoNumber'), f('Body', 'longText', { appendOnly: true, textFormat: 'rich' })]));
    await insertRow(db, tableDesign(db, 'R'), { Body: '<div>hello <b>x</b></div>' }, fr);
    expect(text(ask('R', 'Body', '[ID]=1'))).toMatch(/\] hello x$/);
  });
  it('zero rows is "" (a String), several rows, empty or Null condition, unknown names, brackets are errors; names are case-insensitive', async () => {
    mk();
    await insertRow(db, tableDesign(db, 'T'), { Note: 'a' }, fr); await insertRow(db, tableDesign(db, 'T'), { Note: 'b' }, fr);
    expect(ask('T', 'Note', '[ID]=99')).toEqual({ t: 'str', v: '' });
    expect(err(() => ask('T', 'Note', '[ID]>0'))).not.toBe('no error');
    expect(err(() => ask('T', 'Note', ''))).not.toBe('no error');
    expect(err(() => ask('T', 'Note', null))).not.toBe('no error');
    expect(err(() => ask('Nope', 'Note', '[ID]=1'))).not.toBe('no error');
    expect(err(() => ask('T', 'Nope', '[ID]=1'))).not.toBe('no error');
    expect(err(() => ask('T', 'Other', '[ID]=1'))).not.toBe('no error');
    expect(err(() => ask('[T]', 'Note', '[ID]=1'))).not.toBe('no error');
    expect(err(() => ask('SELECT * FROM T', 'Note', '[ID]=1'))).not.toBe('no error');
    expect(text(ask('t', 'NOTE', '[id]=1'))).toMatch(/\] a$/);
  });
  it('a saved query is no table', () => {
    mk();
    expect(saveObject(db, 'query', 'Q', { formatVersion: '1.0', sql: 'SELECT * FROM T' }, null)).toMatchObject({ ok: true });
    expect(err(() => ask('Q', 'Note', '[ID]=1'))).not.toBe('no error');
  });
  it('Append Only off: an error, the versions are kept', async () => {
    mk();
    await insertRow(db, tableDesign(db, 'T'), { Note: 'a' }, fr);
    const map = [{ name: 'ID', sourceName: 'ID' }, { name: 'Note', sourceName: 'Note' }, { name: 'Other', sourceName: 'Other' }];
    expect(await alterTable(db, 'T', t('T', [f('ID', 'autoNumber'), f('Note', 'longText'), f('Other', 'longText')]), map, { allowDataLoss: true, info: fr })).toMatchObject({ ok: true });
    expect(err(() => ask('T', 'Note', '[ID]=1'))).not.toBe('no error');
    expect(db.prepare("SELECT COUNT(*) AS n FROM bc_history WHERE tbl = 'T'").get()).toEqual({ n: 1 });
  });
  it('the cache key includes lang: fr and en answers differ', async () => {
    mk();
    await insertRow(db, tableDesign(db, 'T'), { Note: 'a' }, fr);
    const req = { fn: 'ColumnHistory', expr: 'Note', domain: 'T', criteria: '[ID]=1', locale: 'fr-FR' };
    const a = domainAnswer(db, { ...req, lang: 'fr' }, {}, false).value;
    const b = domainAnswer(db, { ...req, lang: 'en' }, {}, false).value;
    expect(text(a)).toContain(`Version${NB}:`);
    expect(text(b)).toContain('[Version: ');
    expect(text(domainAnswer(db, { ...req, lang: 'fr' }, {}, false).value)).toBe(text(a));
  });
  it('bc_fn_ColumnHistory in a query column uses (table, column, condition) (Review Focus 5)', async () => {
    mk();
    await insertRow(db, tableDesign(db, 'T'), { Note: 'a' }, fr);
    const row = db.prepare(`SELECT bc_fn_ColumnHistory('fr-FR', 'T', 'Note', '[ID]=' || ID) AS h FROM T`).get() as { h: string };
    expect(row.h).toMatch(new RegExp(`^\\[Version${NB}: .* \\] a$`));
  });
});
