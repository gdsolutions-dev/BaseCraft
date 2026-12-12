import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { RiskProbe } from '../db/location-risk';
import { countRows } from '../db/rows';
import { saveRelation } from '../db/relations';
import { createTable, listTables, tableDesign } from '../db/schema';
import { Session } from '../session';
import { localeInfo } from '../../shared/locale-format';
import { f, t } from '../../shared/test-fixtures';
import { actionCount, runAction } from './action';
import { compileSelect } from './compile';
import { cappedTimeout } from './pass-through';
import { resolve, type QueryRef } from './source';
import { seedSales, seedSalesRelation } from './test-db';

const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:\\Users\\x', windowsDriveType: () => 3 };
let dir: string;
let session: Session;
let db: DatabaseSync;
const ctx = { info: localeInfo('fr-FR'), writeSeq: () => 0, now: () => new Date(2026, 9, 23) };
const opts0 = { skipFailures: false, replaceTable: false };
const q = (name: string): QueryRef => ({ kind: 'query', name });
const sqlRef = (sql: string): QueryRef => ({ kind: 'sql', sql });
const saveQ = (name: string, sql: string) => expect(session.saveObject('query', name, { formatVersion: '1.0', sql }, null)).toEqual({ ok: true });
const rowsOf = (table: string) => {
  const s = db.prepare(`SELECT * FROM "${table}" ORDER BY rowid`);
  s.setReturnArrays(true);
  return s.all() as unknown as unknown[][];
};
const montants = () => rowsOf('Commandes').map((r) => r[2]);
const listTableNames = () => listTables(db).map((x) => x.name);

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcact-'));
  session = Session.create(path.join(dir, 'test.basecraft'), { appVersion: '0.0.0', region: 'fr-FR', probe, sessionId: 'a' });
  db = (session as unknown as { db: DatabaseSync }).db;
  seedSales(db);
});
afterEach(() => {
  session.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

it('update through the write layer, rules checked', async () => {
  saveQ('QMaj', 'UPDATE Commandes SET Montant = Montant - 1 WHERE Client = 1'); // 10.10 -> 9.10; 0.10 -> -0.90 breaks >0
  expect(actionCount(db, q('QMaj'), {}, ctx)).toEqual({ count: 2, table: 'Commandes' });
  expect(await runAction(db, q('QMaj'), {}, opts0, ctx)).toMatchObject({ ok: false, reason: 'rowErrors', failed: 1, total: 2, errors: [{ field: 'Montant', code: 'validation' }],
    byCause: { conversion: 0, key: 0, lock: 0, validation: 1 } });
  expect(montants()).toEqual([10.1, 0.1, 0.2, 99.99, 0.1]); // all rolled back
  expect(await runAction(db, q('QMaj'), {}, { skipFailures: true, replaceTable: false }, ctx)).toEqual({ ok: true, count: 1 });
  expect(montants()).toEqual([9.1, 0.1, 0.2, 99.99, 0.1]);
});

it('an update reports its rows to the status bar every 500 rows, the total being the rows of the read', async () => {
  createTable(db, t('Gros', [f('N', 'number')]));
  db.exec('BEGIN');
  const ins = db.prepare('INSERT INTO "Gros" ("N") VALUES (?)');
  for (let i = 0; i < 1200; i++) ins.run(i);
  db.exec('COMMIT');
  const ticks: [number, number][] = [];
  const r = await runAction(db, sqlRef('UPDATE Gros SET N = N + 1'), {}, opts0, { ...ctx, tick: async (d, n) => { ticks.push([d, n]); } });
  expect(r).toEqual({ ok: true, count: 1200 });
  expect(ticks).toEqual([[500, 1200], [1000, 1200]]);
});

// An overall limit (a browser's call on the desktop's server): the rows are written one by one; once the time is spent the next row throws and the whole query is undone.
// A window's query has none (its user has Cancel, which ends the data process and SQLite undoes the transaction), so a long update still finishes.
const longUpdate = async (limitMs: number | undefined) => {
  createTable(db, t('Gros', [f('N', 'number')]));
  db.exec('BEGIN');
  const ins = db.prepare('INSERT INTO "Gros" ("N") VALUES (?)');
  for (let i = 0; i < 1200; i++) ins.run(i);
  db.exec('COMMIT');
  let at = 1_000_000;
  const spy = vi.spyOn(performance, 'now').mockImplementation(() => at);
  try {
    const run = runAction(db, sqlRef('UPDATE Gros SET N = N + 1'), {}, limitMs === undefined ? opts0 : { ...opts0, limitMs }, { ...ctx, tick: async () => { at += 70_000; } });
    return await run.then((r) => ({ r }), (e: Error) => ({ e }));
  } finally { spy.mockRestore(); }
};
it('an action query past its overall limit stops between records and is undone as a whole', async () => {
  const o = await longUpdate(60_000);
  expect((o as { e: Error }).e.message).toBe('bc:serverError|timeout|The server took too long to answer');
  expect(rowsOf('Gros').map((r) => r[0]).slice(0, 3)).toEqual([0, 1, 2]);   // nothing of the 500 rows written before is left
  expect(rowsOf('Gros').filter((r, i) => r[0] !== i)).toEqual([]);
});
it('a hostile read (a cross join of three tables) ends at the limit, nothing written', async () => {
  createTable(db, t('Gros', [f('N', 'number')]));
  db.exec('BEGIN');
  const ins = db.prepare('INSERT INTO "Gros" ("N") VALUES (?)');
  for (let i = 0; i < 3000; i++) ins.run(i);
  db.exec('COMMIT');
  const started = performance.now();
  const e = await runAction(db, sqlRef('UPDATE Gros AS A, Gros AS B, Gros AS C SET A.N = A.N + 1'), {}, { ...opts0, limitMs: 200 }, ctx).then(() => null, (x: Error) => x);
  expect(e?.message).toBe('bc:serverError|timeout|The server took too long to answer');
  expect(performance.now() - started).toBeLessThan(5000);
  expect(rowsOf('Gros').slice(0, 3).map((r) => r[0])).toEqual([0, 1, 2]);
});
it('a read whose rejecting term is over fewer tables than the join still ends at the limit', async () => {
  createTable(db, t('Gros', [f('N', 'number')]));
  db.exec('BEGIN');
  const ins = db.prepare('INSERT INTO "Gros" ("N") VALUES (?)');
  for (let i = 0; i < 600; i++) ins.run(i);
  db.exec('COMMIT');
  const started = performance.now();
  const e = await runAction(db, sqlRef('UPDATE Gros AS A, Gros AS B, Gros AS C, Gros AS D SET A.N = A.N + 1 WHERE A.N + B.N + C.N < 0'), {}, { ...opts0, limitMs: 200 }, ctx).then(() => null, (x: Error) => x);
  expect(e?.message).toBe('bc:serverError|timeout|The server took too long to answer');
  expect(performance.now() - started).toBeLessThan(5000);
});
it('the rows changed and their order are the same with and without a limit, whatever the shape of the query', async () => {
  const queries = [
    'UPDATE Clients INNER JOIN Commandes ON Clients.[N°] = Commandes.Client SET Clients.Ville = Clients.Ville & "!"',
    'DELETE FROM Commandes WHERE Client IN (SELECT [N°] FROM Clients WHERE Ville = "Lyon")',
    'INSERT INTO Archive (N, M) SELECT Client, Sum(Montant) FROM Commandes GROUP BY Client',
    'INSERT INTO Archive (N, M) SELECT Client, Montant FROM Commandes UNION SELECT [N°], 0 FROM Clients',
    'SELECT Nom, Ville INTO R2 FROM Clients ORDER BY Nom DESC',
  ];
  const play = async (limitMs: number | undefined) => {
    session.close();
    fs.rmSync(path.join(dir, 'test.basecraft'), { force: true });
    session = Session.create(path.join(dir, 'test.basecraft'), { appVersion: '0.0.0', region: 'fr-FR', probe, sessionId: 'a' });
    db = (session as unknown as { db: DatabaseSync }).db;
    seedSales(db);
    createTable(db, t('Archive', [f('N', 'number'), f('M', 'number')]));
    const out: unknown[] = [];
    for (const sql of queries) {
      out.push(await runAction(db, sqlRef(sql), {}, limitMs === undefined ? opts0 : { ...opts0, limitMs }, ctx).catch((e: Error) => e.message));
      for (const tb of ['Clients', 'Commandes', 'Archive', 'R2']) out.push(listTableNames().includes(tb) ? rowsOf(tb) : null);
    }
    return out;
  };
  const without = await play(undefined);
  expect(await play(600_000)).toEqual(without);
  expect(without.some((x) => typeof x === 'object' && x !== null && 'ok' in x && (x as { ok: boolean }).ok)).toBe(true);
});
it('the SQL of a statement with no limit is the one it always was: tick: true keeps its one term, only a limit asks one term per source', () => {
  const sql = (tick?: boolean | 'each') => compileSelect(resolve(db, sqlRef('SELECT Clients.Nom, Commandes.Montant FROM Clients INNER JOIN Commandes ON Clients.[N°] = Commandes.Client')), {}, { locale: 'fr-FR', ...(tick !== undefined && { tick }) }).sql;
  expect(sql()).not.toContain('bc_tick');
  expect(sql(false)).toBe(sql());
  expect(sql(true)).toMatch(/ WHERE bc_tick\("[^"]+"\.rowid, "[^"]+"\.rowid\)$/);   // the single variadic term of main
  expect(sql(true).replace(/ WHERE bc_tick\([^)]*\)$/, '')).toBe(sql());   // nothing else differs
  expect(sql('each').match(/bc_tick\(/g)).toHaveLength(2);
});
it('the rows written and their order are the same with and without a limit over left joins, three tables and an unsorted INSERT ... SELECT on thousands of rows', async () => {
  for (const n of ['Ga', 'Gb', 'Gc']) createTable(db, t(n, [f('K', 'number'), f('V', 'number')]));
  createTable(db, t('Out', [f('A', 'number'), f('B', 'number'), f('C', 'number')]));
  db.exec('BEGIN');
  for (const n of ['Ga', 'Gb', 'Gc']) { const ins = db.prepare(`INSERT INTO "${n}" ("K", "V") VALUES (?, ?)`); for (let i = 0; i < 1500; i++) ins.run((i * 7) % 750, i); }
  db.exec('COMMIT');
  for (const sql of [
    'INSERT INTO Out (A, B, C) SELECT Ga.V, Gb.V, Gc.V FROM (Ga INNER JOIN Gb ON Ga.K = Gb.K) INNER JOIN Gc ON Gb.K = Gc.K',
    'INSERT INTO Out (A, B) SELECT Ga.V, Gb.V FROM Ga LEFT JOIN Gb ON Ga.K = Gb.K AND Gb.V < 300',
    'INSERT INTO Out (A, B, C) SELECT Ga.V, Gb.V, Gc.V FROM (Ga LEFT JOIN Gb ON Ga.K = Gb.K) LEFT JOIN Gc ON Gb.K = Gc.K AND Gc.V > 1000',
    'UPDATE Ga INNER JOIN Gb ON Ga.K = Gb.K SET Ga.V = Gb.V WHERE Gb.V > 700',
  ]) {
    const snap = () => rowsOf('Out').concat(rowsOf('Ga'));
    const base = snap();
    const without = await runAction(db, sqlRef(sql), {}, opts0, ctx);
    const a = snap();
    db.exec('DELETE FROM Out'); db.exec('DELETE FROM Ga'); db.exec('BEGIN');
    const ins = db.prepare('INSERT INTO "Ga" ("K", "V") VALUES (?, ?)'); for (let i = 0; i < 1500; i++) ins.run((i * 7) % 750, i);
    db.exec('COMMIT');
    expect(snap()).toEqual(base);
    expect(await runAction(db, sqlRef(sql), {}, { ...opts0, limitMs: 600_000 }, ctx)).toEqual(without);
    expect(snap()).toEqual(a);
    expect(a.length).toBeGreaterThan(base.length - 1);
    db.exec('DELETE FROM Out');
  }
});
it('a served pass-through statement ends at the smaller of the sheet timeout and what is left of the call, never none', () => {
  expect([cappedTimeout(60, 30_000), cappedTimeout(10, 30_000), cappedTimeout(0, 30_000), cappedTimeout(0, 1)]).toEqual([30, 10, 30, 1]);
});
it('a limit of 0 is already spent, not no limit', async () => {
  createTable(db, t('Gros', [f('N', 'number')]));
  db.prepare('INSERT INTO "Gros" ("N") VALUES (1)').run();
  const e = await runAction(db, sqlRef('UPDATE Gros SET N = N + 1'), {}, { ...opts0, limitMs: 0 }, ctx).then(() => null, (x: Error) => x);
  expect(e?.message).toBe('bc:serverError|timeout|The server took too long to answer');
});
it('with no limit a long update finishes, whatever the clock says', async () => {
  expect(await longUpdate(undefined)).toEqual({ r: { ok: true, count: 1200 } });
});

it('masks are not enforced by action queries', async () => {
  createTable(db, t('Contacts', [f('Nom', 'shortText'), f('Tel', 'shortText', { inputMask: '00\\ 00\\ 00\\ 00\\ 00;0;_' })]));
  db.prepare('INSERT INTO "Contacts" ("Nom") VALUES (?)').run('a');
  expect(await runAction(db, sqlRef('UPDATE Contacts SET Tel = "12"'), {}, opts0, ctx)).toEqual({ ok: true, count: 1 });
  expect(rowsOf('Contacts')).toEqual([['a', '12']]);
});

it('update with a join: one write per join row (DAO: a parent with two orders is written twice, reading its own field again), values converted as the target field stores them', async () => {
  // Commandes 1 and 2 belong to client 1: Clients 1 is written twice (count 2), Ville read again the second time, Nom (the order's date + 1) from the last order; Le gets a date computed by the expression
  expect(await runAction(db, sqlRef('UPDATE Clients INNER JOIN Commandes ON Clients.[N°] = Commandes.Client SET Clients.Ville = Clients.Ville & "!", Clients.Nom = Commandes.Le + 1 WHERE Commandes.Client = 1'), {}, opts0, ctx))
    .toEqual({ ok: true, count: 2 });
  expect(rowsOf('Clients')[0]).toEqual([1, '06/10/2026', 'Lyon!!']);
});

it('delete respects referential integrity', async () => {
  seedSalesRelation(db);
  saveQ('QSup', 'DELETE * FROM Clients WHERE Ville = "Paris"');
  expect(await runAction(db, q('QSup'), {}, opts0, ctx)).toEqual({ ok: false, reason: 'related', table: 'Commandes' });
  expect(countRows(db, 'Clients')).toBe(4);
});

it('delete with a join and a parameter', async () => {
  saveQ('QSupLyon', 'DELETE Commandes.* FROM Commandes INNER JOIN Clients ON Clients.[N°] = Commandes.Client WHERE Clients.Ville = [V]');
  expect(actionCount(db, q('QSupLyon'), { V: 'lyon' }, ctx)).toEqual({ count: 4, table: 'Commandes' });
  expect(() => actionCount(db, q('QSupLyon'), {}, ctx)).toThrow('bc:missingParameter||V');
  expect(await runAction(db, q('QSupLyon'), { V: 'lyon' }, opts0, ctx)).toEqual({ ok: true, count: 4 }); // Lyon and LYON
  expect(countRows(db, 'Commandes')).toBe(1);
});

it('append keeps AutoNumber values and applies defaults / FK', async () => {
  seedSalesRelation(db);
  createTable(db, t('Archive', [f('N', 'autoNumber'), f('M', 'currency'), f('Note', 'shortText', { defaultValue: '"importé"' })]));
  expect(await runAction(db, sqlRef('INSERT INTO Archive (N, M) SELECT [N°], Montant FROM Commandes WHERE Montant > 50'), {}, opts0, ctx)).toEqual({ ok: true, count: 1 });
  expect(rowsOf('Archive')).toEqual([[4, 99.99, 'importé']]);
  expect(await runAction(db, sqlRef('INSERT INTO Commandes (Client, Montant) VALUES (99, 1)'), {}, opts0, ctx)).toMatchObject({ reason: 'rowErrors', errors: [{ code: 'noParent' }] });
  expect(countRows(db, 'Commandes')).toBe(5);
});

it('make table, then exists, then replace', async () => {
  const r = sqlRef('SELECT Client, Sum(Montant) AS Total INTO Totaux FROM Commandes GROUP BY Client');
  expect(actionCount(db, r, {}, ctx)).toEqual({ count: 3, table: 'Totaux' });
  expect(await runAction(db, r, {}, opts0, ctx)).toEqual({ ok: true, count: 3 });
  expect(actionCount(db, sqlRef('SELECT Client INTO totaux FROM Commandes'), {}, ctx).table).toBe('Totaux'); // the table it replaces
  expect(tableDesign(db, 'Totaux').fields.map((x) => [x.name, x.props.type])).toEqual([['Client', 'number'], ['Total', 'currency']]);
  expect(rowsOf('Totaux')).toEqual([[1, 10.2], [2, 0.3], [3, 99.99]]);
  expect(await runAction(db, r, {}, opts0, ctx)).toEqual({ ok: false, reason: 'tableExists', table: 'Totaux' });
  expect(await runAction(db, r, {}, { skipFailures: false, replaceTable: true }, ctx)).toEqual({ ok: true, count: 3 });
  expect(countRows(db, 'Totaux')).toBe(3);
});

it('make table: an AutoNumber becomes a Long Integer, without a key', async () => {
  expect(await runAction(db, sqlRef('SELECT [N°], Nom INTO Copie FROM Clients'), {}, opts0, ctx)).toEqual({ ok: true, count: 4 });
  expect(tableDesign(db, 'Copie').fields.map((x) => [x.name, x.props.type, x.props.numberSize, !!x.props.primaryKey, !!x.props.required]))
    .toEqual([['N°', 'number', 'longInteger', false, false], ['Nom', 'shortText', undefined, false, false]]);
});

it('make table never replaces a query', async () => {
  saveQ('Bilan', 'SELECT * FROM Clients');
  expect(await runAction(db, sqlRef('SELECT * INTO Bilan FROM Commandes'), {}, { skipFailures: false, replaceTable: true }, ctx)).toEqual({ ok: false, reason: 'nameExists', table: 'Bilan' });
});

it('make table never replaces a link', async () => {
  db.exec("INSERT INTO bc_links (name, source_id, remote_name) VALUES ('Bilan', 's', 'Bilan')");
  expect(await runAction(db, sqlRef('SELECT * INTO bilan FROM Commandes'), {}, { skipFailures: false, replaceTable: true }, ctx)).toEqual({ ok: false, reason: 'nameExists', table: 'bilan' });
});

it('a select query is no action query', async () => {
  expect(() => actionCount(db, sqlRef('SELECT * FROM Clients'), {}, ctx)).toThrow('bc:invalidArgument');
});

it('read-only session', async () => {
  saveQ('QMaj', 'UPDATE Commandes SET Montant = Montant - 1 WHERE Client = 1');
  const roSession = Session.open(path.join(dir, 'test.basecraft'), { appVersion: '0.0.0', region: 'fr-FR', probe, sessionId: 'b' });
  try {
    expect(roSession.state.readOnly).toBe(true);
    roSession.setContentEnabled(roSession.activeContent().fingerprint);
    expect(await roSession.runAction(q('QMaj'), {}, opts0)).toEqual({ ok: false, reason: 'readOnly' });
    expect((await roSession.actionCount(q('QMaj'), {})).count).toBe(2);
  } finally {
    roSession.close();
  }
});

it('append without a field list maps each column to the field of its name; VALUES stay positional', async () => {
  createTable(db, t('P', [f('Ville', 'shortText'), f('Nom', 'shortText')]));
  expect(await runAction(db, sqlRef('INSERT INTO P SELECT Nom, Ville FROM Clients WHERE [N°] = 1'), {}, opts0, ctx)).toEqual({ ok: true, count: 1 });
  expect(await runAction(db, sqlRef('INSERT INTO P VALUES ("Lille", "Leroy")'), {}, opts0, ctx)).toEqual({ ok: true, count: 1 });
  expect(rowsOf('P')).toEqual([['Lyon', 'Dupont'], ['Lille', 'Leroy']]);
  // SELECT * from a table with fewer fields: the target's extra field gets its default
  createTable(db, t('P2', [f('N°', 'autoNumber'), f('Nom', 'shortText'), f('Ville', 'shortText'), f('X', 'shortText', { defaultValue: '"?"' })]));
  expect(await runAction(db, sqlRef('INSERT INTO P2 SELECT * FROM Clients'), {}, opts0, ctx)).toEqual({ ok: true, count: 4 });
  expect(rowsOf('P2')[3]).toEqual([4, 'Éric', 'Lyôn', '?']);
  expect(() => actionCount(db, sqlRef('INSERT INTO P SELECT Nom, [N°] FROM Clients'), {}, ctx)).toThrow('bc:queryBind|unknownTarget|N°');
});

it('make table: a column name no table field can take is named; a failed replace keeps the old table and its rows', async () => {
  const join = 'FROM Clients INNER JOIN Commandes ON Clients.[N°] = Commandes.Client';
  expect(await runAction(db, sqlRef(`SELECT Clients.Nom, Commandes.[N°], Clients.[N°] INTO D ${join}`), {}, opts0, ctx))
    .toEqual({ ok: false, reason: 'badColumnName', column: 'Commandes.N°' });
  expect(listTableNames()).not.toContain('D');
  createTable(db, t('D2', [f('X', 'number')]));
  db.prepare('INSERT INTO "D2" VALUES (7)').run();
  expect(await runAction(db, sqlRef(`SELECT Clients.[N°], Commandes.[N°] INTO D2 ${join}`), {}, { skipFailures: false, replaceTable: true }, ctx))
    .toMatchObject({ ok: false, reason: 'badColumnName' });
  expect([rowsOf('D2'), tableDesign(db, 'D2').fields.map((x) => x.name)]).toEqual([[[7]], ['X']]);
  // a table with relations is never replaced: its rows stay
  seedSalesRelation(db);
  expect(await runAction(db, sqlRef('SELECT * INTO Commandes FROM Commandes WHERE Client = 1'), {}, { skipFailures: false, replaceTable: true }, ctx))
    .toEqual({ ok: false, reason: 'hasRelations' });
  expect(countRows(db, 'Commandes')).toBe(5);
});

it('refused rows are counted by cause, as Access words its question', async () => {
  expect(await runAction(db, sqlRef('UPDATE Commandes SET Montant = "abc" WHERE Client = 1'), {}, opts0, ctx))
    .toMatchObject({ reason: 'rowErrors', failed: 0, total: 2, byCause: { conversion: 2, key: 0, lock: 0, validation: 0 } }); // 2 fields set to Null
  createTable(db, t('K', [f('N', 'number'), f('Code', 'shortText', { indexed: 'yesNoDuplicates', required: true })]));
  db.prepare('INSERT INTO "K" VALUES (0, ?)').run('Lyon');
  // Lyon is in K already: a duplicate (key violation); a Null Code breaks Required (validation)
  expect(await runAction(db, sqlRef('INSERT INTO K (N, Code) SELECT [N°], Ville FROM Clients'), {}, opts0, ctx))
    .toMatchObject({ reason: 'rowErrors', failed: 1, total: 4, byCause: { conversion: 0, key: 1, lock: 0, validation: 0 } });
  expect(await runAction(db, sqlRef('INSERT INTO K (N, Code) VALUES (9, Null)'), {}, opts0, ctx))
    .toMatchObject({ reason: 'rowErrors', byCause: { conversion: 0, key: 0, lock: 0, validation: 1 } });
  // under skipFailures, exactly the other rows are written
  expect(await runAction(db, sqlRef('INSERT INTO K (N, Code) SELECT [N°], Ville FROM Clients'), {}, { skipFailures: true, replaceTable: false }, ctx)).toEqual({ ok: true, count: 3 });
  expect(rowsOf('K')).toEqual([[0, 'Lyon'], [2, 'LYON'], [3, 'Paris'], [4, 'Lyôn']]);
});

it('delete: rows held by related records are key violations; run anyway deletes exactly the others', async () => {
  seedSalesRelation(db);
  expect(await runAction(db, sqlRef('DELETE * FROM Clients'), {}, opts0, ctx))
    .toMatchObject({ ok: false, reason: 'rowErrors', failed: 3, total: 4, byCause: { conversion: 0, key: 3, lock: 0, validation: 0 }, errors: Array(3).fill({ field: '', code: 'related', table: 'Commandes' }) });
  expect(countRows(db, 'Clients')).toBe(4);
  expect(await runAction(db, sqlRef('DELETE * FROM Clients'), {}, { skipFailures: true, replaceTable: false }, ctx)).toEqual({ ok: true, count: 1 });
  expect(rowsOf('Clients').map((r) => r[0])).toEqual([1, 2, 3]);
});

it('cascade delete removes exactly the child rows of the deleted parents', async () => {
  const r = saveRelation(db, { name: '', parentTable: 'Clients', parentFields: ['N°'], childTable: 'Commandes', childFields: ['Client'],
    enforce: true, cascadeUpdate: false, cascadeDelete: true, joinType: 1 }, null, localeInfo('fr-FR'));
  expect(r.ok).toBe(true);
  expect(await runAction(db, sqlRef('DELETE * FROM Clients WHERE [N°] = 1'), {}, opts0, ctx)).toEqual({ ok: true, count: 1 });
  expect(rowsOf('Commandes').map((x) => x[0])).toEqual([3, 4, 5]);
  expect(rowsOf('Clients').map((x) => x[0])).toEqual([2, 3, 4]);
});

it('an update reads every value before writing: a swap uses the old values', async () => {
  createTable(db, t('S', [f('A', 'number'), f('B', 'number')]));
  db.prepare('INSERT INTO "S" VALUES (1, 2), (3, 4)').run();
  expect(await runAction(db, sqlRef('UPDATE S SET A = B, B = A'), {}, opts0, ctx)).toEqual({ ok: true, count: 2 });
  expect(rowsOf('S')).toEqual([[2, 1], [4, 3]]);
});

it('run anyway: a value its field cannot store is written as Null and the record kept (Access); only after Yes', async () => {
  const r = sqlRef('UPDATE Commandes SET Le = "pas une date", Montant = 1/0 WHERE Client = 1');
  expect(await runAction(db, r, {}, opts0, ctx)).toMatchObject({ ok: false, reason: 'rowErrors', failed: 0, total: 2,
    byCause: { conversion: 4, key: 0, lock: 0, validation: 0 }, errors: [{ field: 'Montant', code: 'expressionError' }, { field: 'Le', code: 'invalidDate' }, { field: 'Montant', code: 'expressionError' }, { field: 'Le', code: 'invalidDate' }] });
  expect(rowsOf('Commandes')[0]).toEqual([1, 1, 10.1, '2026-10-01 00:00:00']); // nothing written before Yes
  expect(await runAction(db, r, {}, { skipFailures: true, replaceTable: false }, ctx)).toEqual({ ok: true, count: 2 });
  expect(rowsOf('Commandes').slice(0, 2)).toEqual([[1, 1, null, null], [2, 1, null, null]]);
});

it('run anyway: a Required field, a primary key or an Is Not Null rule refuses the Null (validation)', async () => {
  createTable(db, t('R', [f('Code', 'number', { primaryKey: true }), f('Req', 'number', { required: true }), f('NN', 'number', { validationRule: 'Is Not Null' })]));
  const cause = async (sql: string) => {
    const res = await runAction(db, sqlRef(sql), {}, opts0, ctx);
    return res.ok === false && res.reason === 'rowErrors' ? [res.failed, res.byCause] : res;
  };
  const validation = [1, { conversion: 0, key: 0, lock: 0, validation: 1 }];
  expect(await cause('INSERT INTO R VALUES (1, "abc", 1)')).toEqual(validation);
  expect(await cause('INSERT INTO R VALUES ("abc", 1, 1)')).toEqual(validation);
  expect(await cause('INSERT INTO R VALUES (1, 1, "abc")')).toEqual(validation);
  expect(await runAction(db, sqlRef('INSERT INTO R VALUES (1, 1, "abc")'), {}, { skipFailures: true, replaceTable: false }, ctx)).toEqual({ ok: true, count: 0 });
  expect(countRows(db, 'R')).toBe(0);
});

it('conversion counts only fields set to Null: another refusal (an AutoNumber changed) is a rule violation', async () => {
  expect(await runAction(db, sqlRef('UPDATE Clients SET [N°] = 9 WHERE [N°] = 1'), {}, opts0, ctx))
    .toMatchObject({ reason: 'rowErrors', failed: 1, byCause: { conversion: 0, key: 0, lock: 0, validation: 1 }, errors: [{ code: 'readOnly' }] });
});

it('an UPDATE setting an AutoNumber is refused even when no row matches (Access 3113)', async () => {
  expect(await runAction(db, sqlRef('UPDATE Clients SET [N°] = 9 WHERE [N°] = 12345'), {}, opts0, ctx))
    .toMatchObject({ ok: false, reason: 'rowErrors', errors: [{ code: 'readOnly' }] });
});

it('IIf runs only its chosen branch: 1/0 on the other rows gives no error', async () => {
  expect(await runAction(db, sqlRef('UPDATE Clients SET Ville = IIf([N°] = 2, 1 / 0, Nom)'), {}, opts0, ctx))
    .toMatchObject({ reason: 'rowErrors', failed: 0, total: 4, byCause: { conversion: 1, key: 0, lock: 0, validation: 0 }, errors: [{ field: 'Ville', code: 'expressionError' }] });
  expect(await runAction(db, sqlRef('UPDATE Clients SET Ville = IIf([N°] = 2, 1 / 0, Nom)'), {}, { skipFailures: true, replaceTable: false }, ctx)).toEqual({ ok: true, count: 4 });
  expect(rowsOf('Clients').map((r) => r[2])).toEqual(['Dupont', null, 'Durand', 'Éric']);
});

it('an update of a key that is the rowid: moved rows keep their data, a clash refuses as a whole', async () => {
  createTable(db, t('K', [f('Code', 'number', { numberSize: 'longInteger', primaryKey: true }), f('Nom', 'shortText')]));
  db.exec(`INSERT INTO "K" ("Code", "Nom") VALUES (1, 'a'), (2, 'b'), (3, 'c')`);
  const pairs = () => (db.prepare('SELECT Code, Nom FROM K ORDER BY Nom').all() as { Code: number; Nom: string }[]).map((r) => `${r.Nom}${r.Code}`);
  expect(await runAction(db, sqlRef('UPDATE K SET Code = Code + 100'), {}, opts0, ctx)).toEqual({ ok: true, count: 3, renumbered: [{ table: 'K', old: 1, to: 101 }, { table: 'K', old: 2, to: 102 }, { table: 'K', old: 3, to: 103 }] });
  expect(pairs()).toEqual(['a101', 'b102', 'c103']);
  expect(db.prepare('SELECT rowid AS r FROM K ORDER BY Nom').all()).toEqual([{ r: 101 }, { r: 102 }, { r: 103 }]);
  db.exec('UPDATE K SET Code = Code - 100');
  // Access refuses Code + 1 as a whole (a key clash on the way): nothing changes
  expect(await runAction(db, sqlRef('UPDATE K SET Code = Code + 1'), {}, opts0, ctx)).toMatchObject({ ok: false, reason: 'rowErrors', byCause: { key: 2 } });
  expect(pairs()).toEqual(['a1', 'b2', 'c3']);
  // when the user lets the other rows through, no row ends up in another's record
  expect(await runAction(db, sqlRef('UPDATE K SET Code = Code + 1'), {}, { ...opts0, skipFailures: true }, ctx)).toMatchObject({ ok: true });
  expect(pairs()).toEqual(['a1', 'b2', 'c4']);
  // what renumbers nothing says nothing: another field, an insert, a delete
  expect(await runAction(db, sqlRef(`UPDATE K SET Nom = 'z'`), {}, opts0, ctx)).toEqual({ ok: true, count: 3 });
  expect(await runAction(db, sqlRef(`INSERT INTO K (Code, Nom) VALUES (9, 'i')`), {}, opts0, ctx)).toEqual({ ok: true, count: 1 });
  expect(await runAction(db, sqlRef('DELETE FROM K WHERE Code = 9'), {}, opts0, ctx)).toEqual({ ok: true, count: 1 });
});
