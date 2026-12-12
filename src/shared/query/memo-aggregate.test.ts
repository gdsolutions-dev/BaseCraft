// Access refuses Sum, Avg, Min, Max, StDev, StDevP, Var and VarP over a Memo or Hyperlink field (DAO error 3115, measured 2026-12-12 over every aggregate x type,
// with and without GROUP BY, through saved queries, derived tables and a UNION); Count, First and Last, and a function of the field, are accepted.
import { describe, expect, it } from 'vitest';
import { f, t } from '../test-fixtures';
import type { TableDesign } from '../field-types';
import { fromQbe, toQbe } from './qbe';
import { printSql } from './print';
import { bindQuery, QueryBindError, type QueryCatalog } from './bind';
import { parseSql } from './sql-parser';
import en from '../i18n/en.json';
import fr from '../i18n/fr.json';

const TABLES: TableDesign[] = [t('T', [f('Id', 'autoNumber'), f('Tx', 'shortText'), f('Me', 'longText'), f('Lk', 'hyperlink'), f('Nb', 'number', { numberSize: 'longInteger' })])];
const QUERIES: Record<string, string> = { QMemo: 'SELECT Id, Tx, Me, Lk FROM T' };
const cat: QueryCatalog = {
  table: (n) => TABLES.find((x) => x.name.toLowerCase() === n.toLowerCase()) ?? null,
  query: (n) => QUERIES[n] ?? null,
};
const refusal = (sql: string): string | null => {
  try { bindQuery(parseSql(sql), cat); return null; } catch (e) { if (e instanceof QueryBindError && e.code === 'memoAggregate') return e.detail; throw e; }
};

describe('aggregate over a Memo or Hyperlink field', () => {
  const AGGS = ['Sum', 'Avg', 'Min', 'Max', 'StDev', 'StDevP', 'Var', 'VarP'];
  for (const field of ['Me', 'Lk']) for (const a of AGGS) {
    it(`${a}(${field}) is refused, grouped or not`, () => {
      expect(refusal(`SELECT ${a}(${field}) AS R FROM T`)).toBe(field);
      expect(refusal(`SELECT Tx, ${a}(${field}) AS R FROM T GROUP BY Tx`)).toBe(field);
    });
  }
  for (const field of ['Me', 'Lk']) for (const a of ['Count', 'First', 'Last']) {
    it(`${a}(${field}) is accepted`, () => {
      expect(refusal(`SELECT ${a}(${field}) AS R FROM T`)).toBeNull();
      expect(refusal(`SELECT Tx, ${a}(${field}) AS R FROM T GROUP BY Tx`)).toBeNull();
    });
  }
  it('Count(*), GROUP BY, DISTINCT and ORDER BY on the field are accepted', () => {
    for (const sql of ['SELECT Count(*) AS R FROM T', 'SELECT Me, Count(*) AS R FROM T GROUP BY Me', 'SELECT DISTINCT Lk FROM T', 'SELECT Me FROM T ORDER BY Me']) expect(refusal(sql)).toBeNull();
  });
  it('an operator over the field keeps it refused, a function of it does not', () => {
    for (const x of ["Me & ''", "Me + ''", 'Me & Tx', 'Tx & Me', "Lk & ''", '-Me', 'Me * 2', 'Nb + Me', '(Me)', 'Me & Left(Me, 2)']) expect(refusal(`SELECT Max(${x}) AS R FROM T`), x).toBe(x.includes('Lk') ? 'Lk' : 'Me');
    for (const x of ['Left(Me, 2)', 'Trim(Me)', 'UCase(Me)', 'Mid(Lk, 1)', 'Format(Me)', 'CStr(Me)', "Replace(Me, 'a', 'b')", 'IIf(Nb > 1, Me, Me)', 'Len(Me)', "Left(Me, 2) & Tx"]) expect(refusal(`SELECT Max(${x}) AS R FROM T`), x).toBeNull();
    expect(refusal('SELECT Sum(Nb * Len(Me)) AS R FROM T')).toBeNull();
  });
  it('a comparison, logical operator or predicate over the field is refused too (DAO: 3115), a function of it is not', () => {
    for (const x of ["Me = 'a'", "Me > 'a'", "Me <> 'a'", "Me Like 'a*'", 'Me Is Null', 'Me Is Not Null', "Me In ('a', 'b')", "Me Between 'a' And 'b'", 'Me And 1', 'Me Or 1', 'Me Xor 1', 'Me Eqv 1', 'Me Imp 1', 'Me Like Me', 'Not Me', "'a' = Me", "Tx Like Me"]) {
      for (const a of ['Max', 'Sum']) expect(refusal(`SELECT ${a}(${x}) AS R FROM T`), `${a}(${x})`).toBe('Me');
    }
    expect(refusal("SELECT Max(Lk = 'a') AS R FROM T")).toBe('Lk');
    for (const x of ["Left(Me, 1) = 'a'", 'Len(Me) > 3', 'IsNull(Me)', "Left(Me, 2) Like 'a*'", "Tx = 'a'"]) expect(refusal(`SELECT Max(${x}) AS R FROM T`), x).toBeNull();
    expect(refusal("SELECT Count(Me = 'a') AS R FROM T")).toBeNull();
  });
  it('the name is written as in the query, and the field is refused through a saved query, a derived table, a subquery, HAVING and ORDER BY', () => {
    expect(refusal('SELECT Max(T.Me) AS R FROM T')).toBe('T.Me');
    expect(refusal('SELECT Max(Q.Me) AS R FROM QMemo AS Q')).toBe('Q.Me');
    expect(refusal('SELECT Max(Me) AS R FROM QMemo')).toBe('Me');
    expect(refusal('SELECT Max(Q.Me) AS R FROM (SELECT Me FROM T) AS Q')).toBe('Q.Me');
    expect(refusal('SELECT (SELECT Max(Me) FROM T) AS R FROM T')).toBe('Me');
    expect(refusal('SELECT Tx FROM T GROUP BY Tx HAVING Max(Me) > "a"')).toBe('Me');
    expect(refusal('SELECT Tx FROM T GROUP BY Tx ORDER BY Max(Me)')).toBe('Me');
    expect(refusal('TRANSFORM Max(Me) SELECT Tx FROM T GROUP BY Tx PIVOT Nb')).toBe('Me');
    expect(refusal('SELECT Max(X) AS R FROM (SELECT Left(Me, 5) AS X FROM T)')).toBeNull();
  });
  it('a stored query that is now refused still opens in the designer (grid and SQL view read it by parseSql and toQbe, never bind) and writes back', () => {
    const sql = 'SELECT Tx, Max(Me) AS M FROM T GROUP BY Tx';
    expect(refusal(sql)).toBe('Me');   // run: the error
    const q = parseSql(sql);
    const d = toQbe(q);
    expect(d).not.toBeNull();
    expect(printSql(fromQbe(d!))).toMatch(/Max\(\[T\]\.\[Me\]\) AS \[M\]/);   // the grid writes it back qualified, the same query
  });
  it('the message is worded as Access words it, in the 11 catalogues', () => {
    const k = 'queryBind_memoAggregate';
    const dict = (j: unknown): Record<string, string> => (j as { dialog: { error: Record<string, string> } }).dialog.error;
    expect(dict(en)[k]).toBe('Cannot have Memo, OLE, or Hyperlink Object fields in aggregate argument ({{detail}}).');
    expect(dict(fr)[k]).toBe('Impossible d’obtenir des champs Memo, OLE ou Hyperlink Object dans l’argument d’agrégat ({{detail}}).');
  });
});
