// Differential test of native-sql.ts: for every shape moved native, random rows (Null, mixed classes, edge values), the native form
// (CASE WHEN guards THEN native ELSE javascript END) against the JavaScript form alone (`native: false` / outSql(compileValue)):
// same rows, same values, same types, same Nulls, same errors. The text order is run in general and in Turkish.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { nativeOf } from './native-sql';
import { parseCanonical } from './parser';
import { compileSql, compileValue, outSql, type SqlCompileCtx } from './sql';
import { createBaseFile, openBaseFile, registerFunctions } from '../../main/db/file-format';
import { createTable, reconcile, tableDesign } from '../../main/db/schema';
import { quoteIdent, type TableDesign } from '../field-types';
import { f, t } from '../test-fixtures';

type Cell = number | bigint | string | Uint8Array | null;
const TYPED: TableDesign = t('T', [
  f('id', 'autoNumber'), f('l', 'number', { numberSize: 'longInteger' }), f('s', 'number', { numberSize: 'integer' }), f('by', 'number', { numberSize: 'byte' }),
  f('dbl', 'number', { numberSize: 'double' }), f('cur', 'currency'), f('t1', 'shortText'), f('t2', 'shortText'), f('dt1', 'dateTime'), f('dt2', 'dateTime'), f('b', 'yesNo'),
]);

// deterministic generator
let seed = 20261216;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = <A>(xs: A[]): A => xs[Math.floor(rnd() * xs.length)]!;
const maybe = <A>(p: number, v: A): A | null => (rnd() < p ? null : v);

const LONGS = [0, 1, -1, 2, 3, 7, 100, -100, 65535, 2147483647, -2147483648, 2147483646, 1000000, 46340, 46341, 5, 10, 1.5, 7.5, -2.5, 0.5];
const DBLS = [0, 1, -1, 0.5, -0.5, 1.5, 2.5, 0.1, 0.2, 0.3, 1e-7, 123456.789, -3.25, 1e15, 1e300, -1e300, 9007199254740993, 4294967296, 2147483648, 0.00005, 12345678.9];
const CURS = [0, 1, -1, 0.0001, 1234.5678, -1234.5678, 0.5, 2.5, 99999.9999, 922337203685477.5807, 0.1, 0.2, 100, 3.3333, 0.0005, 1e5];
const TEXTS = ['', ' ', 'a', 'A', 'abc', 'ABC', 'Abc ', 'abc  ', ' abc', 'été', 'ÉTÉ', 'İstanbul', 'ISIK', 'ısık', 'isik', 'ß', 'strasse', 'straße', "O'Brien", '12', '1,5', '2026-10-01',
  'x'.repeat(300), '😀', 'a😀b', '👨\u200D👩', 'e\u0301', 'é', '\u212A', 'K', 'k', 'ﬁ', 'ﬃ', 'ǅ', 'a\u0000b', 'Σίσυφος', 'ΑΣ', 'ª', '퟿x', 'İ'.repeat(3), 'ab cd', 'Dupont', 'dupont', '日本語', 'tab\there', 'a\nb'];
const DATES = ['2026-10-01 00:00:00', '2026-02-28 23:59:59', '2024-02-29 12:00:00', '1900-01-01 00:00:00', '1899-12-30 00:00:00', '1899-12-29 23:59:59', '1850-03-04 10:00:00',
  '9999-12-31 23:59:59', '2000-01-01 00:00:00', '2026-01-31 08:30:15', '2026-12-31 23:00:00', '1970-01-01 00:00:00', '1900-02-28 12:00:00', '2026-03-01 00:00:00'];

interface Table { name: string; design: TableDesign; ctx: SqlCompileCtx }
let dir: string;
let db: DatabaseSync;
let typed: Table;
let ext: Table;
let turkish = false; // in the Turkish order a text equality is never native (its guard is false): only the fallback runs
const stats = { exprs: 0, native: 0 };

const ctxOf = (design: TableDesign): SqlCompileCtx =>
  ({ fields: design.fields.map((x) => ({ name: x.name, type: x.props.type, numberSize: x.props.numberSize })), locale: 'en-US' });

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcnat-'));
  const p = path.join(dir, 'test.basecraft');
  createBaseFile(p, '0.0.0');
  db = openBaseFile(p, 'write', '0.0.0').db;
  createTable(db, TYPED);
  const ins = db.prepare('INSERT INTO "T" ("l","s","by","dbl","cur","t1","t2","dt1","dt2","b") VALUES (?,?,?,?,?,?,?,?,?,?)');
  for (let k = 0; k < 400; k++) {
    const row = [maybe(0.12, pick(LONGS)), maybe(0.12, pick([0, 1, -1, 2, 32767, -32768, 100, 5, 7, 1.5, 2.5, -0.5])), maybe(0.12, pick([0, 1, 2, 255, 100, 7, 5])),
      maybe(0.12, pick(DBLS)), maybe(0.12, pick(CURS)), maybe(0.15, pick(TEXTS)), maybe(0.15, pick(TEXTS)), maybe(0.15, pick(DATES)), maybe(0.15, pick(DATES)), maybe(0.1, pick([0, 1]))];
    try { ins.run(...(row as (string | number | null)[])); } catch { /* a value the column's CHECK refuses */ }
  }
  // an adopted table: no CHECK, so any class lands in any column
  db.exec('CREATE TABLE "X" ("id" INTEGER PRIMARY KEY, "n" INT, "r" REAL, "s" TEXT, "s2" TEXT, "d" DATETIME, "d2" DATETIME)');
  const insX = db.prepare('INSERT INTO "X" ("n","r","s","s2","d","d2") VALUES (?,?,?,?,?,?)');
  const junk: Cell[] = ['abc', '1,5', '7', new Uint8Array([1, 2, 3]), 2n ** 60n, 2147483648, -2147483649, 1e300, Number.POSITIVE_INFINITY, 1.5, 0, '', 4294967296];
  const dates: Cell[] = [...DATES, '2026-1-5', '2026-10-01', '2026-10-01 24:00:00', '2026-02-30 00:00:00', '2026-10-01T00:00:00', 'xx', 12, new Uint8Array([9]), '10000-01-01 00:00:00', '0001-01-01 00:00:00'];
  for (let k = 0; k < 300; k++) {
    const c = (good: Cell[], bad: Cell[]): Cell => (rnd() < 0.1 ? null : rnd() < 0.3 ? pick(bad) : pick(good));
    insX.run(...([c(LONGS, junk), c(DBLS, junk), c(TEXTS, [...junk, 'a\u0000b']), c(TEXTS, junk), c(DATES, dates), c(DATES, dates)] as (string | number | bigint | Uint8Array | null)[]));
  }
  reconcile(db);
  typed = { name: 'T', design: tableDesign(db, 'T'), ctx: ctxOf(tableDesign(db, 'T')) };
  ext = { name: 'X', design: tableDesign(db, 'X'), ctx: ctxOf(tableDesign(db, 'X')) };
});
afterAll(() => {
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const show = (v: unknown): string => (v === null ? 'null' : v instanceof Uint8Array ? `blob:${Buffer.from(v).toString('hex')}` : Object.is(v, -0) ? 'real:-0' : `${typeof v}:${String(v)}`);
/** The value of `expr` for every row, in id order, as strings; a row that throws gives its message. */
function rowsOf(table: Table, expr: string, params: (string | number | null)[], truth = false): string[] {
  const shown = (v: unknown): string => show(truth && (typeof v === 'bigint' || typeof v === 'number') ? Number(v) : v); // a condition is 1, 0 or Null: the storage class is not part of it
  const q = db.prepare(`SELECT ${expr} AS r FROM ${quoteIdent(table.name)} ORDER BY "id"`);
  q.setReadBigInts(true);
  try {
    return (q.all(...params) as { r: unknown }[]).map((x) => shown(x.r));
  } catch {
    const one = db.prepare(`SELECT ${expr} AS r FROM ${quoteIdent(table.name)} WHERE "id" = ?`);
    one.setReadBigInts(true);
    const ids = (db.prepare(`SELECT "id" FROM ${quoteIdent(table.name)} ORDER BY "id"`).all() as { id: number }[]).map((x) => x.id);
    return ids.map((id) => { try { return shown((one.get(...params, id) as { r: unknown }).r); } catch (err) { return `error:${(err as Error).message}`; } });
  }
}

/** Condition form (both error modes) and value form of one expression, native against JavaScript. */
function same(table: Table, src: string): void {
  const e = parseCanonical(src);
  for (const onError of ['null', 'throw'] as const) {
    const a = compileSql(e, table.ctx, { onError }), b = compileSql(e, table.ctx, { onError, native: false });
    expect(rowsOf(table, a.sql, a.params, true), `${src} [${onError}]`).toEqual(rowsOf(table, b.sql, b.params, true));
  }
  const n = nativeOf(e, table.ctx, 'value');
  stats.exprs++;
  if (n) {
    stats.native++;
    const js = outSql(compileValue(e, table.ctx));
    const nat = `CASE WHEN ${n.guard} THEN ${n.sql} ELSE ${js.sql} END`;
    expect(rowsOf(table, nat, js.params), `${src} [value]`).toEqual(rowsOf(table, js.sql, js.params));
    // the guard holds for a good share of the rows, so the native branch is what is compared, not only the fallback
    const held = (db.prepare(`SELECT count(*) AS c FROM ${quoteIdent(table.name)} WHERE ${n.guard}`).get() as { c: number | bigint }).c;
    if (!turkish && !src.includes('/ 0')) expect(Number(held), `${src}: guard never holds`).toBeGreaterThan(0);
  }
}

const NUMS = ['[l]', '[s]', '[by]', '[dbl]', '[cur]', '3', '100000', '2147483647', '0'];
const ARITH: string[] = ['([l] + [s]) * [cur]', '([l] + [s]) * 0.0001', '[s] * [cur]', '[s] + [l] + [cur]', '[s] * [s] * [cur]'];
for (const a of NUMS) for (const b of NUMS) for (const op of ['+', '-', '*', '/']) ARITH.push(`${a} ${op} ${b}`);
const MISC = [
  // comparisons of numbers, dates, texts; logic
  '[l] > 3', '[l] = [s]', '[dbl] <> [cur]', '[cur] >= 1234.5678', '[l] < [dbl] And [s] >= 0', '[l] > 3 Or [by] < 5', 'Not [l] > 3', 'Not ([l] > 3 And [s] < 2)', 'Null Or [l] > 3',
  '[l] > 3 And Null', '[dt1] > #2026-01-01#', '[dt1] <= [dt2]', '[dt1] = [dt2]', '[dt1] < #1899-12-30#', '[dt1] >= #1900-01-01 00:00:00#', '[t1] = "abc"', '[t1] = [t2]', '[t1] <> "ABC"',
  '[t1] = "été"', '[t1] = "ISIK"', '[t1] = "isik"', '[t1] = "İstanbul"', '[t1] = ""', '[t1] <> [t2]', '[t1] < "m"', '[t1] Like "a*"', '[b] = True', '[b]',
  // Is Null, In, Between
  '[l] Is Null', '[l] Is Not Null', '[t1] Is Null', '[dt1] Is Not Null', '[l] Is Null Or [s] Is Null', '[l] In (1, 2, 3)', '[l] Not In (1, 2, 3)', '[dbl] In (0.5, 1, 2)', '[cur] In (1, 100)',
  '[l] Between 1 And 100', '[l] Between 100 And 1', '[l] Not Between 1 And 100', '[dbl] Between -1 And 1', '[dt1] Between #2000-01-01# And #2026-12-31#', '[dt1] Between #2026-12-31# And #2000-01-01#',
  '[dt1] Not Between #2000-01-01# And #2026-12-31#',
  // text
  '[t1] & [t2]', '[t1] & "x"', '"x" & [t1]', '[t1] & [t2] = "abc"', '[t1] + [t2]', '[t1] + "x"', '[t1] & [t2] & [t1] & [t2] & [t1]', 'Len([t1])', 'Len([t1]) > 3', 'Len([t1] & [t2])', 'UCase([t1])',
  'LCase([t1])', 'UCase([t1]) = "ABC"', 'Left([t1], 2)', 'Right([t1], 2)', 'Right([t1], 0)', 'Mid([t1], 2)', 'Mid([t1], 2, 3)', 'Mid([t1], 5, 2)', 'Left([t1], 2) = "ab"', 'InStr([t1], "b")',
  'InStr([t1], "B") > 0', 'InStr([t1], "x y")', 'Left([t1] & [t2], 4)', 'Len(UCase([t1] & "é"))',
  // dates
  'Year([dt1])', 'Month([dt1])', 'Day([dt1])', 'Hour([dt1])', 'Minute([dt1])', 'Second([dt1])', 'Year([dt1]) = 2026', 'Year([dt1]) * 100 + Month([dt1])', 'DateDiff("d", [dt1], [dt2])',
  'DateDiff("yyyy", [dt1], [dt2])', 'DateDiff("m", [dt1], [dt2])', 'DateDiff("d", [dt1], [dt2]) > 30', 'DateAdd("d", 5, [dt1])', 'DateAdd("d", -5, [dt1])', 'DateAdd("d", 36500, [dt1])',
  'DateAdd("d", 5, [dt1]) > [dt2]', 'Format([dt1], "yyyy-mm")', 'Format([dt1], "yyyy-mm-dd")', 'Format([dt1], "yyyy")', 'Format([dt1], "mm")', 'Format([dt1], "dd")', 'Format([dt1], "yyyymm")',
  'Format([dt1], "yyyy-mm") = "2026-10"', 'Format([dt1], "yyyy-mm") & "-" & [t1]',
  // IIf
  'IIf([l] > 3, 1, 2)', 'IIf([l] > 3, [dbl], [cur])', 'IIf([l] > 3, "a", "b")', 'IIf([l] > 3, [t1], [t2])', 'IIf([l] > 3, [dt1], [dt2])', 'IIf([l] > 3, 1, 2) > 1', 'IIf([t1] = "abc", 1, 0) = 1',
  'IIf([l] Is Null, 0, [l])', 'IIf([l] > 3, Null, 5)', 'IIf([l] > 3, [t1], Null)', 'IIf([l] > 3, 1 / [s], 0)', 'IIf([l] > 3, [l] * [s], [l] + [s]) + 1', 'IIf([s] = 0, 0, 100 / [s]) > 5',
  // mixes
  '[l] * [s] + [by] > 100', '([l] + [s]) * [cur]', '[cur] * 2', '[cur] * [cur]', '[cur] * 1.5', '[dbl] * 0.5', '-[l]', '-[cur] + 1', '-[dbl] > 0', '[l] + 1 In (1, 2, 3)', 'Len([t1]) + Year([dt1])',
  'Year([dt1]) = Year([dt2])', '[l] = 2147483647', '[l] + 1 > 2147483647', '[l] * 2 = 4294967294', '[s] * [s] * [s] > 0',
];
const TEXTY = MISC.filter((x) => /\[t[12]\]/.test(x));
const ADOPTED = [
  '[n] > 3', '[n] + 1', '[n] * [n]', '[n] / 2', '[n] In (1, 2, 3)', '[n] Between 1 And 100', '[n] Is Null', '[r] > 0.5', '[r] + [n]', '[r] * 2', '[r] / [n]', '[n] = [r]', '-[n]',
  '[s] = "abc"', '[s] & [s2]', '[s] = [s2]', 'Len([s])', 'UCase([s])', 'Left([s], 2)', 'Mid([s], 2, 3)', 'InStr([s], "b")', '[s] + [s2]', 'Len([s]) > 2',
  '[d] > #2026-01-01#', '[d] < [d2]', 'Year([d])', 'Month([d])', 'Day([d])', 'Hour([d])', 'DateDiff("d", [d], [d2])', 'DateDiff("m", [d], [d2])', 'DateAdd("d", 3, [d])', 'Format([d], "yyyy-mm")',
  '[d] Between #2000-01-01# And #2026-12-31#', 'IIf([n] > 3, [s], [s2])', 'IIf([d] > [d2], [n], [r])', 'IIf([s] = "abc", 1, 0)', '[d] Is Null', '[d] = [d2]',
];

describe('native-sql: native against JavaScript form', () => {
  it.each(ARITH)('arithmetic %s', (s) => { same(typed, s); same(typed, `(${s}) > 5`); });
  it.each(MISC)('typed table: %s', (s) => { same(typed, s); });
  it.each(ADOPTED)('adopted table (any class in any column): %s', (s) => { same(ext, s); });
  it('the native form is used for a good share of the catalog', () => {
    expect(stats.exprs).toBeGreaterThan(400);
    expect(stats.native / stats.exprs).toBeGreaterThan(0.6);
  });
  describe('Turkish text order', () => {
    beforeAll(() => { registerFunctions(db, 'turkish'); turkish = true; });
    afterAll(() => { registerFunctions(db, 'general'); turkish = false; });
    it.each(TEXTY)('typed table: %s', (s) => { same(typed, s); });
    it.each(ADOPTED.filter((x) => /\[s2?\]/.test(x)))('adopted table: %s', (s) => { same(ext, s); });
  });
});
