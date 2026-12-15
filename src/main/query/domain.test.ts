import { afterEach, beforeEach, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { RiskProbe } from '../db/location-risk';
import { Session } from '../session';
import type { Value } from '../../shared/expr/ast';
import { domainAnswer, domainValue, keptCount } from './domain';
import { createTable } from '../db/schema';
import { f, t } from '../../shared/test-fixtures';
import { pageQuerySource } from './source';
import { runAction } from './action';
import { localeInfo } from '../../shared/locale-format';
import { seedSales } from './test-db';

const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:\\Users\\x', windowsDriveType: () => 3 };
let dir: string;
let session: Session;
let db: DatabaseSync;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcdom-'));
  session = Session.create(path.join(dir, 't.basecraft'), { appVersion: '0.0.0', region: 'fr-FR', probe, sessionId: 'a' });
  db = (session as unknown as { db: DatabaseSync }).db;
  seedSales(db);
});
afterEach(() => { session.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const call = (fn: string, expr: string, domain: string, criteria: string | null = null): Value => { try { return domainValue(db, { fn, expr, domain, criteria, locale: 'fr-FR' }); } catch (e) { throw new Error(String((e as { detail?: string }).detail)); } };
const n = (v: number) => expect.objectContaining({ t: 'num', v });

it('answers the twelve functions over a table', () => {
  expect(call('DLookup', '[Nom]', 'Clients', '[N°]=2')).toEqual({ t: 'str', v: 'Martin' });
  expect(call('DCount', '*', 'Commandes')).toEqual(n(5));
  expect(call('DCount', '[Client]', '[Commandes]', '[Client]=1')).toEqual(n(2));
  expect(call('DSum', '[Montant]', 'Commandes', '[Client]=2')).toEqual(n(0.3));
  expect(call('DMax', '[Montant]', 'Commandes')).toEqual(n(99.99));
  expect(call('DMin', '[Montant]', 'Commandes')).toEqual(n(0.1));
  expect(call('DFirst', '[Nom]', 'Clients')).toEqual({ t: 'str', v: 'Dupont' });
  expect(call('DLast', '[Nom]', 'Clients')).toEqual({ t: 'str', v: 'Éric' });
  expect(call('DAvg', '[Client]', 'Commandes', '[Client]<3')).toEqual(n(1.5));
  expect(call('DVarP', '[Client]', 'Commandes', '[Client]<3')).toEqual(n(0.25));
});

it('no row: Null, and 0 for DCount', () => {
  expect(call('DLookup', '[Nom]', 'Clients', '[N°]=99')).toBeNull();
  expect(call('DCount', '*', 'Clients', '[N°]=99')).toEqual(n(0));
  expect(call('DSum', '[Montant]', 'Commandes', '[Client]=99')).toBeNull();
});

it('a date criterion in US order, a text criterion', () => {
  expect(call('DCount', '*', 'Commandes', '[Le]=#10/21/2026#')).toEqual(n(2));
  expect(call('DLookup', '[N°]', 'Clients', "[Nom]='Durand'")).toEqual(n(3));
  expect(call('DLookup', '[N°]', 'Clients', '[Nom]="Durand" And [Ville]="Paris"')).toEqual(n(3));
});

it('a saved query is a domain, with or without brackets', () => {
  session.saveObject('query', 'QLyon', { formatVersion: '1.0', sql: "SELECT [N°], Nom FROM Clients WHERE Ville = 'Lyon'" }, null);
  expect(call('DCount', '*', 'QLyon')).toEqual(n(2));
  expect(call('DCount', '*', '[QLyon]')).toEqual(n(2));
});

it('an unknown table, an unknown field, a function the library does not have, a star for a lookup: an error', () => {
  expect(() => call('DLookup', '[Nom]', 'Nope')).toThrow();
  expect(() => call('DLookup', '[Nope]', 'Clients')).toThrow();
  expect(() => call('DLookup', '[Nom]', 'Clients', 'MyPythonFn([N°])=1')).toThrow();
  expect(() => call('DLookup', '*', 'Clients')).toThrow();
  expect(() => call('DLookup', '[Nom]', 'Clients', '[N°]=')).toThrow();
  expect(() => call('DSum', '[Nom]', 'Clients')).toThrow();   // Access sums no text
});

it('a subquery or another domain function in the criterion, as Access reads them', () => {
  expect(call('DLookup', '[Nom]', 'Clients', '[N°] In (SELECT [Client] FROM Commandes WHERE [Montant]>50)')).toEqual({ t: 'str', v: 'Durand' });
  expect(call('DLookup', '[Nom]', 'Clients', '[N°]=DMax("Client","Commandes")')).toEqual({ t: 'str', v: 'Durand' });
});

it('a saved query with a parameter: the parameters named, then given', () => {
  session.saveObject('query', 'QDep', { formatVersion: '1.0', sql: 'SELECT [N°], Nom FROM Clients WHERE [N°] >= [TempVars]![mini]' }, null);
  expect(() => call('DCount', '*', 'QDep')).toThrow();
  expect(domainValue(db, { fn: 'DCount', expr: '*', domain: 'QDep', criteria: null, locale: 'fr-FR', params: { '[TempVars]![mini]': 3 } }, { '[TempVars]![mini]': 3 })).toEqual(n(2));
});

it('an update and an append query read a domain', async () => {
  const ctx = { info: localeInfo('fr-FR'), writeSeq: () => 0, now: () => new Date(2026, 9, 23) };
  const opts = { skipFailures: false, replaceTable: false };
  const rows = () => (db.prepare('SELECT "Client", "Montant" FROM "Commandes" ORDER BY rowid').all() as { Client: number; Montant: number }[]);
  await runAction(db, { kind: 'sql', sql: 'UPDATE Commandes SET Montant = DLookup("Montant","Commandes","[N°]=1") + 1 WHERE [N°] = 2' }, {}, opts, ctx);
  expect(rows()[1]!.Montant).toBeCloseTo(11.1);
  await runAction(db, { kind: 'sql', sql: 'INSERT INTO Commandes (Client, Montant) SELECT [N°], DCount("*","Commandes") FROM Clients WHERE [N°] = 4' }, {}, opts, ctx);
  expect(rows().at(-1)).toEqual({ Client: 4, Montant: 5 });
});

it('kept answers follow the writes', () => {
  expect(call('DCount', '*', 'Clients')).toEqual(n(4));
  db.exec(`INSERT INTO "Clients" ("Nom") VALUES ('Nouveau')`);
  expect(call('DCount', '*', 'Clients')).toEqual(n(5));
  db.exec(`DELETE FROM "Clients" WHERE "Nom" = 'Nouveau'`);
  expect(call('DCount', '*', 'Clients')).toEqual(n(4));
});

it('in a query: a calculated column, a criterion, a sort', () => {
  session.saveObject('query', 'QNoms', { formatVersion: '1.0', sql: 'SELECT [N°], DLookup("Nom","Clients","[N°]=" & [Client]) AS Qui, DCount("*","Commandes","[Client]=" & [Client]) AS Combien FROM Commandes WHERE DLookup("Ville","Clients","[N°]=" & [Client]) = "Paris"' }, null);
  const page = pageQuerySource(db, { kind: 'query', name: 'QNoms' }, { offset: 0, limit: 50 }, { info: localeInfo('fr-FR'), writeSeq: () => 0 });
  expect(page.rows).toEqual([[4, 'Durand', 1]]);
});

it('a query reading itself ends with an error, not a loop', () => {
  session.saveObject('query', 'QSelf', { formatVersion: '1.0', sql: 'SELECT [N°], DCount("*","QSelf") AS C FROM Clients' }, null);
  const page = pageQuerySource(db, { kind: 'query', name: 'QSelf' }, { offset: 0, limit: 5 }, { info: localeInfo('fr-FR'), writeSeq: () => 0 });
  expect(page.rows.length).toBeGreaterThan(0);   // the cells are errors (Null), the query itself runs
});

const seedT = (): void => {
  createTable(db, t('T', [f('N', 'autoNumber'), f('V', 'number', { numberSize: 'longInteger' }), f('P', 'currency'), f('D', 'dateTime'), f('M', 'longText')]));
  db.exec(`INSERT INTO "T" ("V","P","D","M") VALUES (NULL, 1.5, '2026-01-01 00:00:00', 'a'), (7, NULL, NULL, ''), (NULL, 2.25, '2026-03-01 00:00:00', NULL)`);
};

it('DFirst and DLast give the first and the last record\'s own value, Null included; an empty memo is Null', () => {
  seedT();
  expect(call('DFirst', 'V', 'T')).toBeNull();
  expect(call('DLast', 'V', 'T')).toBeNull();
  expect(call('DLast', 'V', 'T', 'N<=2')).toEqual(n(7));
  expect(call('DLast', 'M', 'T', 'N=2')).toBeNull();
  expect(call('DLast', 'P', 'T')).toEqual(expect.objectContaining({ v: 2.25 }));
});

it('a criterion as Access reads it: <> Null, a text as the whole condition, a text against a number', () => {
  seedT();
  expect(call('DCount', '*', 'T', 'V<>Null')).toEqual(n(1));
  expect(call('DCount', '*', 'T', '"x"')).toEqual(n(3));
  expect(() => call('DCount', '*', 'T', "V>'5'")).toThrow();
  expect(() => call('DCount', '*', 'T', "D='2026-01-01'")).toThrow();
});

it('a rolled-back write leaves nothing kept: not in a transaction, not to a savepoint', () => {
  seedT();
  expect(call('DMax', 'V', 'T')).toEqual(n(7));
  db.exec('BEGIN');
  db.exec('INSERT INTO "T" ("V") VALUES (99)');
  expect(call('DMax', 'V', 'T')).toEqual(n(99));
  expect(domainAnswer(db, { fn: 'DMax', expr: 'V', domain: 'T', criteria: 'N>0', locale: 'fr-FR' }).keep).toBe(false);
  db.exec('ROLLBACK');
  expect(call('DMax', 'V', 'T')).toEqual(n(7));
  expect(call('DMax', 'V', 'T', 'N>0')).toEqual(n(7));
  db.exec('BEGIN; SAVEPOINT a; INSERT INTO "T" ("V") VALUES (50);');
  expect(call('DMax', 'V', 'T', 'N>0')).toEqual(n(50));
  db.exec('ROLLBACK TO a; RELEASE a;');
  expect(call('DMax', 'V', 'T', 'N>0')).toEqual(n(7));
  db.exec('COMMIT');
  expect(call('DMax', 'V', 'T')).toEqual(n(7));
});

it('nothing is kept for the clock, chance or a nested domain call, at any depth', () => {
  seedT();
  const keep = (e: string, d: string, c: string | null) => domainAnswer(db, { fn: 'DCount', expr: e, domain: d, criteria: c, locale: 'fr-FR' }).keep;
  expect(keep('*', 'T', 'N>0')).toBe(true);
  expect(keep('*', 'T', 'D<Now()')).toBe(false);
  expect(keep('*', 'T', 'D<Date()')).toBe(false);
  expect(keep('*', 'T', 'Rnd()<2')).toBe(false);
  expect(keep('*', 'T', 'V<DMax("V","T")')).toBe(false);
  session.saveObject('query', 'QNow', { formatVersion: '1.0', sql: 'SELECT N FROM T WHERE D < Now()' }, null);
  session.saveObject('query', 'QOver', { formatVersion: '1.0', sql: 'SELECT N FROM QNow' }, null);
  expect(keep('*', 'QOver', null)).toBe(false);
  session.saveObject('query', 'QPlain', { formatVersion: '1.0', sql: 'SELECT N FROM T' }, null);
  expect(keep('*', 'QPlain', null)).toBe(true);
});

it('another connection\'s commit is seen by the next call that asks fresh', () => {
  seedT();
  const file = (session as unknown as { file?: string }).file ?? path.join(os.tmpdir(), 'unused');
  void file;
  // `call` is domainValue (not fresh: another connection's commit is looked for at most every 5 ms, so a fast machine answers from the kept value); this test asks fresh, as a form or a macro does.
  const fresh = (e: string, c: string | null) => domainAnswer(db, { fn: 'DMax', expr: e, domain: 'T', criteria: c, locale: 'fr-FR' }).value;
  expect(fresh('V', 'N>0')).toEqual(n(7));
  const other = new DatabaseSync((db.prepare('PRAGMA database_list').get() as { file: string }).file);
  for (let i = 0; i < 30; i++) {
    other.exec(`INSERT INTO "T" ("V") VALUES (${1000 + i})`);
    expect(fresh('V', 'N>0')).toEqual(n(1000 + i));
    expect(fresh('V', null)).toEqual(n(1000 + i));
  }
  other.close();
});

it('SQLite\'s own aggregate gives the answers of the exact ones, on random data with Nulls', () => {
  createTable(db, t('R', [f('N', 'autoNumber'), f('V', 'number', { numberSize: 'longInteger' }), f('P', 'currency'), f('D', 'dateTime'), f('S', 'number', { numberSize: 'double' })]));
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const ins = db.prepare('INSERT INTO "R" ("V","P","D","S") VALUES (?,?,?,?)');
  for (let i = 0; i < 400; i++) ins.run(rnd() < 0.2 ? null : Math.floor(rnd() * 100000) - 50000, rnd() < 0.2 ? null : Math.round(rnd() * 1e6) / 100, rnd() < 0.2 ? null : `20${10 + Math.floor(rnd() * 15)}-0${1 + Math.floor(rnd() * 9)}-1${Math.floor(rnd() * 9)} 00:00:00`, rnd() < 0.2 ? null : rnd() * 100);
  for (const fn of ['DMax', 'DMin', 'DSum', 'DCount']) for (const col of ['V', 'P', 'D', 'S', 'N']) {
    const native = call(fn, col, 'R');          // no criterion: SQLite's aggregate
    const exact = call(fn, col, 'R', 'N>0');    // a criterion: the exact accumulators
    expect(native, `${fn}(${col})`).toEqual(exact);
  }
  expect(call('DCount', '*', 'R')).toEqual(call('DCount', '*', 'R', 'N>0'));
});

it('an action query that fails in the middle leaves no answer behind (through the write layer)', async () => {
  const ctx = { info: localeInfo('fr-FR'), writeSeq: () => 0, now: () => new Date(2026, 9, 23) };
  expect(call('DMax', '[N°]', 'Commandes')).toEqual(n(5));
  expect(call('DMax', '[N°]', 'Commandes', '[N°]>0')).toEqual(n(5));
  // the rule Montant > 0 refuses the third new row: the whole query is undone
  const r = await runAction(db, { kind: 'sql', sql: 'INSERT INTO Commandes (Client, Montant) SELECT [N°], DMax("[N°]","Commandes") - 4 + [N°] * 0 - ([N°] - 1) * 5 FROM Clients' }, {}, { skipFailures: false, replaceTable: false }, ctx);
  expect(r.ok).toBe(false);
  expect(call('DMax', '[N°]', 'Commandes')).toEqual(n(5));
  expect(call('DMax', '[N°]', 'Commandes', '[N°]>0')).toEqual(n(5));
  expect(call('DCount', '*', 'Commandes', '[N°]>0')).toEqual(n(5));
});

it('a saved query redefined is read again', () => {
  seedT();
  session.saveObject('query', 'QV', { formatVersion: '1.0', sql: 'SELECT N FROM T WHERE V IS NOT NULL' }, null);
  expect(call('DCount', '*', 'QV')).toEqual(n(1));
  session.saveObject('query', 'QV', { formatVersion: '1.0', sql: 'SELECT N FROM T' }, 'QV');
  expect(call('DCount', '*', 'QV')).toEqual(n(3));
});

it('the answers kept are bounded by their size, values included: a long text under many criteria does not pile up', () => {
  createTable(db, t('Notes', [f('N°', 'autoNumber'), f('Nom', 'shortText'), f('Memo', 'longText')]));
  db.prepare('INSERT INTO "Notes" ("Nom", "Memo") VALUES (?, ?)').run('n', 'x'.repeat(3_000_000));
  for (let i = 0; i < 12; i++) expect((call('DLookup', 'Memo', 'Notes', `[N°]=1 AND Nom<>"a${i}"`) as { v: string }).v.length).toBe(3_000_000);
  expect(keptCount(db)).toBeLessThanOrEqual(5);   // 16,000,000 characters hold five of these answers
  db.prepare('UPDATE "Notes" SET "Memo" = ?').run('y'.repeat(17_000_000));
  call('DLookup', 'Memo', 'Notes', '[N°]=1');
  expect(keptCount(db)).toBe(0);   // an answer above the whole budget is not kept (the write that changed the text emptied the rest)
});

// a domain that is a GROUP BY (totals) query, a crosstab or a query with a calculated column
const totals = (name: string, sql: string) => session.saveObject('query', name, { formatVersion: '1.0', sql }, null);
it('a totals query as a domain: count, sum, criteria on the group field and on the aggregated column', () => {
  totals('QTot', 'SELECT Client, Sum(Montant) AS SumOfMontant, Count(*) AS N, Sum(Montant) * 2 AS Double FROM Commandes GROUP BY Client');
  expect(call('DCount', '*', 'QTot')).toEqual(n(3));
  expect(call('DCount', '*', '[QTot]', '[Client]=1')).toEqual(n(1));
  expect(call('DCount', '[Client]', 'QTot', '[SumOfMontant]>1')).toEqual(n(2));
  expect(call('DSum', '[SumOfMontant]', 'QTot')).toEqual(expect.objectContaining({ t: 'num' }));
  expect(call('DSum', 'N', 'QTot', 'Client<3')).toEqual(n(4));
  expect(call('DSum', 'Double', 'QTot')).toEqual(expect.objectContaining({ t: 'num' }));
  expect(call('DLookup', 'N', 'QTot', 'Client=2')).toEqual(n(2));
  expect(call('DMax', 'SumOfMontant', 'QTot', 'N>1')).toEqual(expect.objectContaining({ t: 'num' }));
  expect(call('DCount', '*', 'QTot', 'N>1 And Client>0')).toEqual(n(2));
});
it('a totals query with HAVING, TOP, ORDER BY and a domain function inside', () => {
  totals('QTot2', 'SELECT Client, Sum(Montant) AS Tot, DCount("*","Clients") AS NC FROM Commandes GROUP BY Client HAVING Sum(Montant) > 0.25');
  expect(call('DCount', '*', 'QTot2')).toEqual(n(3));
  expect(call('DSum', 'NC', 'QTot2')).toEqual(n(12));
  totals('QTot3', 'SELECT TOP 2 Client, Sum(Montant) AS Tot FROM Commandes GROUP BY Client ORDER BY Sum(Montant) DESC');
  expect(call('DCount', '*', 'QTot3')).toEqual(n(2));
  expect(call('DCount', '*', 'QTot3', 'Tot>50')).toEqual(n(1));
  totals('QTot4', 'SELECT Clients.Ville, Count(Commandes.[N°]) AS CountOfN, Sum(Commandes.Montant) AS SumOfMontant FROM Clients INNER JOIN Commandes ON Clients.[N°] = Commandes.Client GROUP BY Clients.Ville');
  expect(call('DCount', '*', 'QTot4', "Ville='Lyon'")).toEqual(n(1));
  expect(call('DSum', 'CountOfN', 'QTot4')).toEqual(n(5));
  expect(call('DSum', '[SumOfMontant]', 'QTot4', 'Ville Like "L*"')).toEqual(expect.objectContaining({ t: 'num' }));
});
it('a totals query without GROUP BY, with no rows, or with unnamed columns as a domain', () => {
  totals('QAll', 'SELECT Sum(Montant) AS Tot, Count(*) FROM Commandes');
  expect(call('DCount', '*', 'QAll')).toEqual(n(1));
  expect(call('DLookup', 'Tot', 'QAll')).toEqual(expect.objectContaining({ t: 'num' }));
  expect(call('DLookup', 'Expr1000', 'QAll')).toEqual(n(5));
  totals('QNone', 'SELECT Client, Sum(Montant) AS Tot FROM Commandes WHERE Montant > 1000 GROUP BY Client');
  expect(call('DCount', '*', 'QNone')).toEqual(n(0));
  expect(call('DSum', 'Tot', 'QNone')).toBeNull();
  totals('QEmpty', 'SELECT Sum(Montant) AS Tot FROM Commandes WHERE Montant > 1000');
  expect(call('DCount', '*', 'QEmpty')).toEqual(n(1));
  expect(call('DSum', 'Tot', 'QEmpty')).toBeNull();
});

// a crosstab as a domain (Access measured 2026-12-14: DCount, DSum, DLookup... answer over the crosstab's rows and columns)
const xt = () => {
  createTable(db, t('T', [f('ID', 'autoNumber'), f('Client', 'number', { numberSize: 'longInteger' }), f('Mois', 'shortText'), f('Montant', 'number', { numberSize: 'longInteger' })]));
  db.exec("INSERT INTO T (Client, Mois, Montant) VALUES (1,'Jan',10),(1,'Feb',20),(2,'Jan',5),(3,'Feb',7),(3,'Feb',3)");
  session.saveObject('query', 'QX', { formatVersion: '1.0', sql: 'TRANSFORM Sum(Montant) AS S SELECT Client, Sum(Montant) AS Total FROM T GROUP BY Client PIVOT Mois' }, null);
  session.saveObject('query', 'QXF', { formatVersion: '1.0', sql: "TRANSFORM Sum(Montant) AS S SELECT Client FROM T GROUP BY Client PIVOT Mois In ('Jan','Feb','Mar')" }, null);
  session.saveObject('query', 'QXC', { formatVersion: '1.0', sql: 'TRANSFORM Count(Montant) SELECT Client FROM T WHERE Montant > 5 GROUP BY Client PIVOT Mois' }, null);
};
it('a crosstab as a domain: counts, sums and lookups over its rows, with or without a criterion on a pivoted column', () => {
  xt();
  expect(call('DCount', '*', 'QX')).toEqual(n(3));
  expect(call('DCount', '[Jan]', 'QX')).toEqual(n(2));
  expect(call('DCount', '*', 'QX', '[Jan]>5')).toEqual(n(1));
  expect(call('DCount', '*', 'QX', '[Jan] Is Null')).toEqual(n(1));
  expect(call('DCount', '*', 'QX', '[Feb]>=10')).toEqual(n(2));
  expect(call('DCount', '*', 'QX', 'Total>20')).toEqual(n(1));
  expect(call('DCount', '*', 'QX', '[Jan]>5 And [Feb]>5')).toEqual(n(1));
  expect(call('DSum', '[Jan]', 'QX')).toEqual(n(15));
  expect(call('DSum', '[Feb]', 'QX', '[Jan]>5')).toEqual(n(20));
  expect(call('DSum', 'Total', 'QX')).toEqual(n(45));
  expect(call('DLookup', '[Feb]', 'QX', 'Client=1')).toEqual(n(20));
  expect(call('DLookup', '[Jan]', 'QX', 'Client=3')).toBeNull();
  expect(call('DLookup', '[Jan]', 'QX', '[Feb]=20')).toEqual(n(10));
  expect(call('DMax', '[Feb]', 'QX')).toEqual(n(20));
  expect(call('DMin', '[Jan]', 'QX')).toEqual(n(5));
  expect(call('DAvg', '[Feb]', 'QX')).toEqual(n(15));
  expect(call('DFirst', '[Jan]', 'QX')).toEqual(n(10));
});
it('a crosstab with fixed headings or a WHERE as a domain; a pivoted column the data has none of is an error unless the headings are fixed', () => {
  xt();
  expect(call('DCount', '*', 'QXF')).toEqual(n(3));
  expect(call('DCount', '*', 'QXF', '[Mar] Is Null')).toEqual(n(3));
  expect(call('DSum', '[Mar]', 'QXF')).toBeNull();
  expect(call('DLookup', '[Mar]', 'QXF', 'Client=1')).toBeNull();
  expect(call('DCount', '*', 'QXC')).toEqual(n(2));
  expect(call('DSum', '[Jan]', 'QXC')).toEqual(n(1));
  expect(() => call('DCount', '*', 'QX', '[Mar]>0')).toThrow();
});
it('a crosstab with a PARAMETERS clause is a domain too; its expansion is kept for the next key, dropped when the file changes', () => {
  xt();
  session.saveObject('query', 'QXP', { formatVersion: '1.0', sql: 'PARAMETERS [m] Long; TRANSFORM Sum(Montant) AS S SELECT Client FROM T WHERE Montant >= [m] GROUP BY Client PIVOT Mois' }, null);
  const ask = (m: number, crit: string | null = null) => { try { return domainValue(db, { fn: 'DCount', expr: '*', domain: 'QXP', criteria: crit, locale: 'fr-FR', params: { m: m } }, { m: m }); } catch (e) { throw new Error(String((e as { detail?: string }).detail)); } };
  expect(ask(0)).toEqual(n(3));
  expect(ask(6)).toEqual(n(2));
  expect(ask(6, 'Client=1')).toEqual(n(1));   // another key, the same parameter values
  expect(ask(6, 'Client=3')).toEqual(n(1));
  db.exec("INSERT INTO T (Client, Mois, Montant) VALUES (9,'Mar',50)");
  expect(ask(6)).toEqual(n(3));
});
it('a crosstab expansion made inside a write transaction is not kept: a ROLLBACK brings the old headings back', () => {
  xt();
  db.exec('BEGIN');
  db.exec("INSERT INTO T (Client, Mois, Montant) VALUES (9,'Mar',50)");
  expect(call('DCount', '*', 'QX', '[Mar] Is Null')).toEqual(n(3));   // a heading added in the transaction
  db.exec('ROLLBACK');
  expect(() => call('DCount', '*', 'QX', '[Mar] Is Null')).toThrow();   // the data has no Mar again
  db.exec('BEGIN');
  db.exec("DELETE FROM T WHERE Mois = 'Feb'");
  expect(() => call('DCount', '*', 'QX', '[Feb]>0')).toThrow();   // a heading gone in the transaction
  db.exec('ROLLBACK');
  expect(call('DCount', '*', 'QX', '[Feb]>=10')).toEqual(n(2));
});
it('a saved query redefined (saved under its own name) is read again by the next domain call, a plain SELECT or a crosstab', () => {
  xt();
  session.saveObject('query', 'QV', { formatVersion: '1.0', sql: 'SELECT [N°] FROM Clients' }, null);
  expect(call('DCount', '*', 'QV')).toEqual(n(4));
  expect(session.saveObject('query', 'QV', { formatVersion: '1.0', sql: "SELECT [N°] FROM Clients WHERE Ville = 'Lyon'" }, 'QV')).toEqual({ ok: true });
  expect(call('DCount', '*', 'QV')).not.toEqual(n(4));
  expect(call('DCount', '*', 'QX')).toEqual(n(3));
  session.saveObject('query', 'QX', { formatVersion: '1.0', sql: 'TRANSFORM Sum(Montant) AS S SELECT Client FROM T WHERE Client = 1 GROUP BY Client PIVOT Mois' }, 'QX');
  expect(call('DCount', '*', 'QX')).toEqual(n(1));
});
