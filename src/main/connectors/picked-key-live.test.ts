// Issue #13: a server's view, or a table without a primary key, writable under the fields its user picked; the same cases on a real
// PostgreSQL (BASECRAFT_PG_TEST_URL) and a real SQL Server (BASECRAFT_MSSQL_TEST_URL), through the session. Skipped without their URL.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ServerKind } from '../../shared/api';
import type { SqlValue } from '../../shared/coerce';
import { systemProbe } from '../db/location-risk';
import { Session } from '../session';
import { liveParams, liveUrl, withSchema } from './postgres/live';
import { mssqlLive, mssqlUrl, withDatabase } from './sqlserver/live';

type Run = (sql: string) => Promise<unknown>;
interface Env { kind: ServerKind; run: Run; params: Record<string, unknown>; user: string; password: string; at(name: string): string /* the link name offered */ }
const postgres = (fn: (e: Env) => Promise<void>) => withSchema(async (client, schema) => {
  const { params, login } = liveParams();
  await fn({ kind: 'postgresql', run: (sql) => client.query(sql), params: { ...params }, ...login, at: (n) => `${schema}_${n}` });
});
const sqlServer = (fn: (e: Env) => Promise<void>) => withDatabase(async (admin, database) => {
  const { params, login } = mssqlLive();
  await fn({ kind: 'sqlserver', run: (sql) => admin.query(sql), params: { ...params, database }, ...login, at: (n) => n });
});

/** A front-end logged in to the server, closed and deleted afterwards. */
async function withFront(e: Env, fn: (s: Session) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-picked-'));
  const s = Session.create(path.join(dir, 'front.basecraft'), { appVersion: '0.0.0', region: 'en-US', probe: systemProbe() });
  try {
    await s.inspectServer(e.kind, e.params, e.user, e.password);
    await fn(s);
  } finally {
    await s.close();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
}
const rowsOf = async (s: Session, name: string) => (await s.page(name, { offset: 0, limit: 100 })).rows;
const byName = async (s: Session, name: string, nom: string) => (await rowsOf(s, name)).find((r) => r.values[1] === nom)!;
const record = (values: SqlValue[]) => ({ id: values[0]!, nom: values[1]!, qte: values[2]!, actif: values[3]! });

for (const [label, url, on] of [['PostgreSQL', liveUrl, postgres], ['SQL Server', mssqlUrl, sqlServer]] as const) {
  const bit = label === 'PostgreSQL' ? 'boolean' : 'bit', yes = label === 'PostgreSQL' ? 'true' : '1', no = label === 'PostgreSQL' ? 'false' : '0';
  const SETUP = [
    `CREATE TABLE base (id int NOT NULL PRIMARY KEY, nom varchar(50), qte int, actif ${bit} NOT NULL DEFAULT ${yes})`,
    `INSERT INTO base VALUES (1, 'Ana', 5, ${yes}), (2, 'Bob', 5, ${yes}), (3, 'Cid', NULL, ${yes}), (4, 'Dan', 7, ${no})`,
    `CREATE VIEW v AS SELECT id, nom, qte, actif FROM base WHERE actif = ${yes}`,
    `CREATE VIEW grp AS SELECT qte, count(*) AS n FROM base WHERE qte IS NOT NULL GROUP BY qte`,
  ];
  describe.skipIf(!url)(`a picked key on ${label} (live)`, () => {
    const start = (fn: (e: Env, s: Session) => Promise<void>, extra: string[] = []) => on(async (e) => { for (const q of [...SETUP, ...extra]) await e.run(q); await withFront(e, (s) => fn(e, s)); });

    it('a view linked without a key is read-only, with one it is written: insert, update, conflict, delete', async () => {
      await start(async (e, s) => {
        const v = e.at('v');
        const offered = (await s.inspectServer(e.kind, e.params, e.user, e.password)).tables;
        expect(offered.find((t) => t.name === v)).toMatchObject({ readOnly: true, keyFields: ['id', 'nom', 'qte'] }); // never the Yes/No
        expect(offered.find((t) => t.name === e.at('base'))).not.toHaveProperty('keyFields');
        expect(await s.createServerLinks(e.kind, e.params, [v])).toEqual({ ok: true });
        expect((await s.describeSource({ kind: 'table', name: v })).updatable).toBe(false);
        expect((await rowsOf(s, v))[0]!.rowid).toBeNaN();
        await expect(s.update(v, 'x', { nom: 'Z' })).rejects.toThrow('read-only base');

        expect(await s.setLinkKey(v, ['id'])).toEqual({ ok: true });
        expect((await s.describeSource({ kind: 'table', name: v })).updatable).toBe(true);
        expect((await s.listLinks())[0]).toMatchObject({ key: ['id'], keyFields: ['id', 'nom', 'qte'] });
        const ana = await byName(s, v, 'Ana');
        const saved = await s.update(v, ana.rowid, { nom: 'Anna' }, record(ana.values));
        expect(saved).toMatchObject({ ok: true, values: [1, 'Anna', 5, 1] });
        // saved again with the reference the save returned
        expect(await s.update(v, (saved as { rowid: string }).rowid, { qte: '6' }, { ...record(ana.values), nom: 'Anna' })).toMatchObject({ ok: true, values: [1, 'Anna', 6, 1] });

        // another user changed the row since it was read
        const bob = await byName(s, v, 'Bob');
        await e.run("UPDATE base SET qte = 50 WHERE id = 2");
        expect(await s.update(v, bob.rowid, { nom: 'Bobby' }, record(bob.values))).toMatchObject({ ok: false, conflict: 'changed', current: [2, 'Bob', 50, 1] });
        await e.run('DELETE FROM base WHERE id = 2');
        expect(await s.update(v, bob.rowid, { nom: 'Bobby' }, record(bob.values))).toEqual({ ok: false, conflict: 'deleted' });

        expect(await s.insert(v, { id: '9', nom: 'Eve', qte: '1', actif: true })).toMatchObject({ ok: true, values: [9, 'Eve', 1, 1] });
        expect(await s.delete(v, [(await byName(s, v, 'Eve')).rowid])).toEqual({ ok: true, count: 1 });
        expect((await rowsOf(s, v)).map((r) => r.values[0])).toEqual([1, 3]);
      });
    });

    it('a change that takes the row out of the view is saved, never told deleted', async () => {
      await start(async (e, s) => {
        const v = e.at('v');
        expect(await s.createServerLinks(e.kind, e.params, [v], { [v]: ['id'] })).toEqual({ ok: true });
        const ana = await byName(s, v, 'Ana');
        expect(await s.update(v, ana.rowid, { actif: false, nom: 'Out' }, record(ana.values))).toMatchObject({ ok: true, values: [1, 'Out', 5, 0] });
        expect((await rowsOf(s, v)).map((r) => r.values[0])).toEqual([2, 3]);
        expect(await s.insert(v, { id: '8', nom: 'Hid', actif: false })).toMatchObject({ ok: true }); // written, not shown
        await e.run(`UPDATE base SET actif = ${yes} WHERE id IN (1, 8)`);
        expect((await rowsOf(s, v)).map((r) => r.values[1])).toEqual(['Out', 'Bob', 'Cid', 'Hid']);
      });
    });

    it('a key two rows share, or with a Null, is refused; one that stops being unique writes nothing', async () => {
      await start(async (e, s) => {
        const v = e.at('v'), heap = e.at('heap');
        expect(await s.createServerLinks(e.kind, e.params, [v], { [v]: ['qte'] })).toEqual({ ok: false, reason: 'keyNull', names: [v] });
        expect(await s.createServerLinks(e.kind, e.params, [heap], { [heap]: ['b'] })).toEqual({ ok: false, reason: 'keyDuplicate', names: [heap] });
        expect(await s.listLinks()).toEqual([]);
        await expect(s.createServerLinks(e.kind, e.params, [v], { [v]: ['actif'] })).rejects.toThrow('bc:invalidArgument');
        expect(await s.createServerLinks(e.kind, e.params, [heap], { [heap]: ['a', 'b'] })).toEqual({ ok: true }); // a table without a primary key, two fields
        const [one, two] = await rowsOf(s, heap);
        expect(await s.update(heap, one!.rowid, { c: 'x' }, { a: 1, b: 1, c: null })).toMatchObject({ ok: true, values: [1, 1, 'x'] });
        await e.run("INSERT INTO heap VALUES (2, 1, 'twin')");
        await expect(s.update(heap, two!.rowid, { c: 'y' }, { a: 2, b: 1, c: null })).rejects.toThrow(`bc:serverError|keyNotUnique|${heap}`);
        await expect(s.delete(heap, [two!.rowid])).rejects.toThrow('keyNotUnique');
        expect((await rowsOf(s, heap)).map((r) => r.values[2]).sort()).toEqual([null, 'twin', 'x'].sort());
      }, ['CREATE TABLE heap (a int NOT NULL, b int NOT NULL, c varchar(10))', 'INSERT INTO heap (a, b) VALUES (1, 1), (2, 1)']);
    });

    it('the key outlives Refresh Link; a key field gone makes the view read-only; a primary key added wins', async () => {
      await start(async (e, s) => {
        const v = e.at('v'), heap = e.at('heap');
        await s.createServerLinks(e.kind, e.params, [v, heap], { [v]: ['id'], [heap]: ['a'] });
        expect((await s.refreshLinks([v]))[0]).toMatchObject({ state: 'ok', key: ['id'] });
        expect(await s.relinkServer([v], e.kind, e.params)).toEqual({ ok: true });
        expect((await s.listLinks()).find((l) => l.name === v)).toMatchObject({ key: ['id'] });
        await e.run('DROP VIEW v'); await e.run(`CREATE VIEW v AS SELECT nom, qte FROM base`);
        expect((await s.refreshLinks([v]))[0]).toMatchObject({ key: [], keyFields: ['nom', 'qte'] });
        expect((await s.describeSource({ kind: 'table', name: v })).updatable).toBe(false);
        await e.run('ALTER TABLE heap ADD PRIMARY KEY (a)');
        expect((await s.refreshLinks([heap]))[0]).not.toHaveProperty('keyFields');
        await expect(s.setLinkKey(heap, [])).rejects.toThrow('bc:invalidArgument');
      }, ['CREATE TABLE heap (a int NOT NULL, c varchar(10))']);
    });

    it('a view the server cannot update says so; queries write through the key', async () => {
      await start(async (e, s) => {
        const v = e.at('v'), grp = e.at('grp');
        await s.createServerLinks(e.kind, e.params, [v, grp], { [v]: ['id'], [grp]: ['qte'] });
        const [g] = await rowsOf(s, grp);
        await expect(s.update(grp, g!.rowid, { n: '3' }, {})).rejects.toThrow('bc:serverError|');
        s.setContentEnabled(s.activeContent().fingerprint, true);
        const go = (sql: string) => s.runAction({ kind: 'sql', sql }, {}, { skipFailures: false, replaceTable: false });
        expect(await go(`UPDATE [${v}] SET qte = 11 WHERE nom = 'Bob'`)).toMatchObject({ ok: true, count: 1 });
        expect(await go(`DELETE FROM [${v}] WHERE id = 3`)).toMatchObject({ ok: true, count: 1 });
        const q = { kind: 'sql', sql: `SELECT id, nom, qte FROM [${v}] WHERE qte > 10` } as const, page = await s.pageSource(q, { offset: 0, limit: 10 });
        expect(page.rows).toEqual([[2, 'Bob', 11]]);
        expect(await s.saveSource(q, { rowid: page.rowids[0]!, values: { nom: 'Rob' }, expected: { id: 2, nom: 'Bob', qte: 11 } })).toMatchObject({ ok: true });
        expect((await rowsOf(s, v)).map((r) => r.values.slice(0, 3))).toEqual([[1, 'Ana', 5], [2, 'Rob', 11]]);
      });
    });
  });
}
