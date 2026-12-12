import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs, { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { createBaseFile, openBaseFile } from './db/file-format';
import type { RiskProbe } from './db/location-risk';
import { createTable } from './db/schema';
import { ReadOnlyError, Session, type SessionDeps } from './session';
import { f, own, t } from '../shared/test-fixtures';
import { ACCESS_PASSWORD } from '../../tests/fixtures/access/expected';
import { hasAccess } from './import/access-export';

// E2: `noAccess` makes hasAccess() answer false, as on a PC without Microsoft Access.
let noAccess = false;
vi.mock('./import/access-export', async (orig) => {
  const real = await orig<typeof import('./import/access-export')>();
  return { ...real, hasAccess: () => !noAccess && real.hasAccess() };
});

// The file's own properties (readFileStructure): `fileStructure` replaces them for one test, `structureReads` counts the reads.
let fileStructure: (() => unknown) | null = null;
const structureReads = vi.fn();
vi.mock('./import/access-file-structure', async (orig) => {
  const real = await orig<typeof import('./import/access-file-structure')>();
  return { ...real, readFileStructure: (...a: Parameters<typeof real.readFileStructure>) => { structureReads(); return fileStructure ? fileStructure() : real.readFileStructure(...a); } };
});

// C2 Task 3: a front-end with a local Notes; Ventes.accdb (`access`) and Ventes-mdp.accdb (`protectedCopy`) copied beside it.
const fixture = (name: string) => join(__dirname, '../../tests/fixtures/access', name);
let dir: string;
let fe: string;
let access: string;
let protectedCopy: string;
let s: Session;
const opened: Session[] = [];
const probe: RiskProbe = { platform: 'win32', env: {}, homedir: 'C:\\Users\\x', windowsDriveType: () => 3 };
const deps: SessionDeps = { appVersion: '0.0.0', region: 'fr-FR', probe, lockDeps: { now: () => 0 }, sessionId: 'a' };
const open = (p: string) => { const x = Session.open(p, deps); opened.push(x); return x; };
const def = (sql: string) => ({ formatVersion: '1.0', sql });
const link = () => expect(s.createLinks(access, own(['Clients', 'Commandes']))).toEqual({ ok: true });

beforeEach(() => {
  dir = fs.realpathSync.native(fs.mkdtempSync(join(os.tmpdir(), 'bcaccess-')));
  fe = join(dir, 'front.basecraft');
  access = join(dir, 'Ventes.accdb');
  protectedCopy = join(dir, 'Ventes-mdp.accdb');
  copyFileSync(fixture('Ventes.accdb'), access);
  copyFileSync(fixture('Ventes-mdp.accdb'), protectedCopy);
  createBaseFile(fe, '0.0.0');
  const db = openBaseFile(fe, 'write', '0.0.0').db;
  createTable(db, t('Notes', [f('N°', 'autoNumber'), f('Texte', 'shortText')]));
  db.close();
  s = open(fe);
});
afterEach(() => {
  for (const x of opened.splice(0)) x.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('Access sources in the session (C2 Task 3)', () => {
  it('an Access file is linked, read, filtered and totalled', async () => {
    const info = s.inspectLinkFile(access);
    expect(info.kind).toBe('access');
    expect(info.tables).toEqual([
      { name: 'Clients', taken: false, skipped: ['Photo'] }, { name: 'Commandes', taken: false }, { name: 'Divers', taken: false }]);
    link();
    expect(s.listTables().find((x) => x.name === 'Clients')!.link).toEqual({ kind: 'access', path: access });
    expect((await s.page('Clients', { offset: 0, limit: 10 })).rows).toHaveLength(4);
    // R11: Access's text semantics on the copy (case-insensitive, accent-sensitive): Lyon and LYON, not Lyôn
    expect((await s.page('Clients', { offset: 0, limit: 10, filter: [{ field: 'Ville', criteria: '"Lyon"' }] })).rows.map((r) => r.values[1])).toEqual(['Dupont', 'Martin']);
    expect((await s.pageSource({ kind: 'sql', sql: 'SELECT Client, Sum(Montant) AS Total, Count(*) AS Nb FROM Commandes GROUP BY Client' }, { offset: 0, limit: 10 })).rows)
      .toEqual([[1, 10.2, 2], [2, 0.3, 2], [3, 99.99, 1]]);
    expect((await s.describeSource({ kind: 'table', name: 'Clients' })).updatable).toBe(false);
    expect(s.listLinks().map((l) => [l.name, l.kind, l.state])).toEqual([['Clients', 'access', 'ok'], ['Commandes', 'access', 'ok']]);
    expect(s.listRelations()).toEqual([]);
  });

  it('every write is refused and the file is unchanged', async () => { // R8, Review Focus 5
    link();
    const before = readFileSync(access);
    await expect(s.insert('Clients', { Nom: 'X' })).rejects.toThrow(ReadOnlyError);
    await expect(s.update('Clients', 1, { Nom: 'X' })).rejects.toThrow(ReadOnlyError);
    s.setContentEnabled(s.activeContent().fingerprint);
    expect(await s.runAction({ kind: 'sql', sql: 'UPDATE Clients SET Ville = "X"' }, {}, { skipFailures: false, replaceTable: false })).toMatchObject({ ok: false, reason: 'readOnly' });
    expect(() => s.saveObject('query', 'QI', def('SELECT Nom INTO Copie FROM Clients'), null)).not.toThrow(); // PF4: a Make-Table from a link writes in the front-end
    expect(readFileSync(access)).toEqual(before);
    expect(existsSync(`${access}.lock`)).toBe(false);
    expect(readdirSync(dir).filter((x) => x.endsWith('.laccdb') || x.endsWith('.ldb'))).toEqual([]);
  });

  it('a changed file is reread and totals follow', async () => { // R4, Review Focus 4
    link();
    const q = async () => (await s.pageSource({ kind: 'sql', sql: 'SELECT Sum(Montant) FROM Commandes' }, { offset: 0, limit: 1 })).rows[0][0];
    expect(await q()).toBe(110.49);
    copyFileSync(fixture('Ventes-modifie.accdb'), access);
    utimesSync(access, new Date(), new Date(Date.now() + 2000));
    expect(await q()).toBe(115.49);
    expect((await s.page('Clients', { offset: 0, limit: 10 })).rows[2].values).toContain('Marseille');
  });

  it('Refresh Link rebuilds the copy even when size and time are kept', async () => {
    const modified = readFileSync(fixture('Ventes-modifie.accdb'));
    const padded = Buffer.alloc(modified.length); // Ventes.accdb with zero pages up to the modified file's size
    readFileSync(fixture('Ventes.accdb')).copy(padded);
    const when = 1_700_000_000; // whole seconds: kept exactly by every file system
    writeFileSync(access, padded);
    utimesSync(access, when, when);
    link();
    expect(await s.count('Commandes')).toBe(5);
    writeFileSync(access, modified);
    utimesSync(access, when, when);
    expect(await s.count('Commandes')).toBe(5); // same size and time: the copy is kept (R4's limit)
    expect((await s.refreshLinks(['Commandes'])).map((l) => l.state)).toEqual(['ok']);
    expect(await s.count('Commandes')).toBe(6);
  });

  it('a half-written file fails once, then reads again', async () => { // R4, Review Focus 1
    link();
    expect((await s.page('Clients', { offset: 0, limit: 10 })).rows).toHaveLength(4);
    writeFileSync(access, readFileSync(fixture('Ventes.accdb')).subarray(0, 8192));
    await expect(s.page('Clients', { offset: 0, limit: 1 })).rejects.toThrow('|cannotOpen|');
    copyFileSync(fixture('Ventes.accdb'), access);
    expect((await s.page('Clients', { offset: 0, limit: 10 })).rows).toHaveLength(4);
    expect((await s.page('Notes', { offset: 0, limit: 1 })).rows).toEqual([]);
  });

  it('a table gone from the file is missingTable, the others still read', async () => {
    expect(s.createLinks(access, own(['Clients', 'Divers']))).toEqual({ ok: true });
    s.close();
    const db = openBaseFile(fe, 'write', '0.0.0').db;
    db.prepare(`UPDATE bc_links SET remote_name = 'Absente' WHERE name = 'Divers'`).run();
    db.close();
    s = open(fe);
    await expect(s.page('Divers', { offset: 0, limit: 1 })).rejects.toThrow(`bc:linkUnavailable|missingTable|${access}`);
    expect((await s.page('Clients', { offset: 0, limit: 10 })).rows).toHaveLength(4);
  });

  it('a protected file asks for its password, which is kept in memory only', async () => { // R7, Review Focus 2
    expect(() => s.inspectLinkFile(protectedCopy)).toThrow(`bc:linkUnavailable|needsPassword|${protectedCopy}`);
    expect(s.unlockAccess(protectedCopy, 'faux', true)).toBe(false);
    expect(() => s.inspectLinkFile(protectedCopy)).toThrow('|needsPassword|');
    expect(s.unlockAccess(protectedCopy, ACCESS_PASSWORD, true)).toBe(true);
    expect(s.inspectLinkFile(protectedCopy).tables.map((x) => x.name)).toEqual(['Clients', 'Commandes', 'Divers']);
    expect(s.createLinks(protectedCopy, own(['Divers']))).toEqual({ ok: true });
    expect((await s.page('Divers', { offset: 0, limit: 1 })).rows).toHaveLength(1);
    s.close();
    expect(readFileSync(fe).includes(Buffer.from(ACCESS_PASSWORD, 'utf8'))).toBe(false);
    expect(readFileSync(fe).includes(Buffer.from(ACCESS_PASSWORD, 'utf16le'))).toBe(false);
    s = open(fe);
    let err = '';
    try { await s.page('Divers', { offset: 0, limit: 1 }); } catch (e) { err = (e as Error).message; }
    expect(err).toBe(`bc:linkUnavailable|needsPassword|${protectedCopy}`);
    expect(s.listLinks().map((l) => l.state)).toEqual(['needsPassword']);
    expect(s.unlockAccess(protectedCopy, ACCESS_PASSWORD, false)).toBe(true); // a source of the front-end: no pick needed
    expect((await s.page('Divers', { offset: 0, limit: 1 })).rows).toHaveLength(1);
  });

  it('unlock refuses a path that is neither a source nor picked', () => {
    expect(() => s.unlockAccess('/etc/passwd', 'x', false)).toThrow('bc:invalidArgument');
    expect(() => s.unlockAccess(protectedCopy, 'x', false)).toThrow('bc:invalidArgument');
  });

  it('convert to a local table copies the Access rows', async () => { // R8
    link();
    expect(s.convertLink('Commandes')).toEqual({ ok: true });
    expect(s.listTables().find((x) => x.name === 'Commandes')!.link).toBeUndefined();
    expect((await s.page('Commandes', { offset: 0, limit: 10 })).rows).toHaveLength(5);
    expect(s.tableDesign('Commandes').fields.find((x) => x.name === 'Montant')!.props.type).toBe('currency');
  });

  it('a query joining an Access link and a local table reads (batch 20)', async () => {
    link();
    await s.insert('Notes', { Texte: 'Dupont' });
    expect((await s.pageSource({ kind: 'sql', sql: 'SELECT Texte, Ville FROM Notes INNER JOIN Clients ON Notes.Texte = Clients.Nom' }, { offset: 0, limit: 5 })).rows).toEqual([['Dupont', 'Lyon']]);
  });
});

describe('Access import in the session (E1 Task 3)', () => {
  const count = (name: string) => { const db = openBaseFile(fe, 'readOnly', '0.0.0').db; try { return (db.prepare(`SELECT count(*) AS n FROM "${name}"`).get() as { n: number }).n; } finally { db.close(); } };
  const tableNames = () => s.listTables().map((x) => x.name);
  const withLocalClients = () => { s.close(); const db = openBaseFile(fe, 'write', '0.0.0').db; createTable(db, t('clients', [f('Nom', 'shortText')])); db.close(); s = open(fe); };

  it('inspectAccessImport: offered names (the Attachment field is imported, not skipped), a name in use is numbered', () => {
    withLocalClients();
    const info = s.inspectAccessImport(access);
    expect(info.tables).toEqual([
      { name: 'Clients1', remote: 'Clients', taken: false },
      { name: 'Commandes', remote: 'Commandes', taken: false }, { name: 'Divers', remote: 'Divers', taken: false }]);
    expect(info.linked).toEqual([]); expect(info.warnSize).toBe(false);
  });
  it('inspectAccessImport: a file that is not Access is refused', () => {
    expect(() => s.inspectAccessImport(fe)).toThrow(/^bc:linkUnavailable\|fileNotAccess\|/); // the true cause, not « cannotOpen »
  });
  it('importAccessTables: imports under the numbered name and keeps the local table', async () => {
    withLocalClients();
    const r = await s.importAccessTables(access, ['Clients']);
    expect(r.ok && r.tables).toEqual([{ name: 'Clients1', remote: 'Clients', rows: 4 }]);
    expect(count('clients')).toBe(0); expect(count('Clients1')).toBe(4);
  });
  it('importAccessTables: an empty list is an import (File > Open: only the other objects come with it)', async () => {
    const before = tableNames();
    const r = await s.importAccessTables(access, []);
    expect(r.ok && r.tables).toEqual([]);
    expect(tableNames()).toEqual(before);
  });
  it('importAccessTables: a table the file does not hold creates nothing', async () => {
    expect(await s.importAccessTables(access, ['Clients', 'Absente'])).toEqual({ ok: false, reason: 'missingTables', names: ['Absente'] });
    expect(tableNames()).not.toContain('Clients');
  });
  it('importAccessTables: the file deleted after the list is cannotOpen', async () => {
    s.inspectAccessImport(access); fs.rmSync(access);
    await expect(s.importAccessTables(access, ['Clients'])).rejects.toThrow(/^bc:linkUnavailable\|cannotOpen\|/);
  });
  it('a protected file: needsPassword, then imported once unlocked; no password in the result', async () => {
    expect(() => s.inspectAccessImport(protectedCopy)).toThrow(/^bc:linkUnavailable\|needsPassword\|/);
    expect(s.unlockAccess(protectedCopy, ACCESS_PASSWORD, true)).toBe(true);
    const r = await s.importAccessTables(protectedCopy, ['Divers']);
    expect(r.ok).toBe(true); expect(JSON.stringify(r)).not.toContain(ACCESS_PASSWORD);
  });
  it('interrupt during an Access import cancels it and answers true', async () => {
    const p = s.importAccessTables(access, ['Clients', 'Commandes'], async () => { expect(await s.interrupt()).toBe(true); });
    expect(await p).toEqual({ ok: false, reason: 'cancelled' }); expect(tableNames()).not.toContain('Clients');
  });
  it('a read-only front-end refuses the import', async () => {
    const ro = Session.open(fe, { ...deps, sessionId: 'b' }); opened.push(ro); // s holds the lock: this one is read-only
    expect(ro.state.readOnly).toBe(true);
    await expect(ro.importAccessTables(access, ['Clients'])).rejects.toThrow();
  });
});

describe('Access import with the exact structure (E2 Task 4)', () => {
  const FIXTURE = join(__dirname, '../../tests/fixtures/access/Ventes-complet.export');
  const COMPLET = join(__dirname, '../../tests/fixtures/access/Ventes-complet.accdb');
  const present = existsSync(COMPLET) && process.env.BASECRAFT_ACCESS_TESTS === '1'; // opt-in: starts real Access (npm run test:access)
  const tableNames = () => s.listTables().map((x) => x.name);
  let complet: string;
  beforeEach(() => { noAccess = false; complet = join(dir, 'Ventes-complet.accdb'); if (present) copyFileSync(COMPLET, complet); });

  it('inspectAccessImport tells whether this PC can export', () => {
    expect(s.inspectAccessImport(access).canExport).toBe(hasAccess());
    noAccess = true;
    expect(s.inspectAccessImport(access).canExport).toBe(false);
  });
  it.skipIf(!present)('a folder export gives the exact structure', async () => {
    const r = await s.importAccessTables(complet, ['Commandes', 'Clients'], undefined, { kind: 'folder', dir: FIXTURE });
    expect(r.ok && r.report.lines).toContainEqual({ code: 'structureExact', object: 'Commandes' });
  });
  it.skipIf(!present)('a folder made from another file, and a broken one, create nothing', async () => {
    const before = tableNames();
    const emptyDir = join(dir, 'empty'); mkdirSync(emptyDir);
    expect(await s.importAccessTables(access, ['Clients'], undefined, { kind: 'folder', dir: FIXTURE })).toEqual({ ok: false, reason: 'export', failure: 'otherSource' });
    expect(await s.importAccessTables(complet, ['Clients'], undefined, { kind: 'folder', dir: emptyDir })).toEqual({ ok: false, reason: 'export', failure: 'badFolder' });
    expect(tableNames()).toEqual(before);
  });
  it.skipIf(!present)('queries: true with an export folder imports the queries', async () => {
    const r = await s.importAccessTables(complet, ['Clients', 'Commandes', 'Divers'], undefined, { kind: 'folder', dir: FIXTURE }, undefined, undefined, true);
    expect(r.ok && r.queries.map((q) => q.name)).toEqual(['QParVille', 'QTotaux']);
    expect(s.listObjects('query').map((o) => o.name)).toEqual(['QParVille', 'QTotaux']);
  });
  it('the file only gives the exact structure too: keys and indexes read from the file itself', async () => {
    const r = await s.importAccessTables(access, ['Clients', 'Commandes'], undefined, { kind: 'file' });
    const lines = r.ok ? r.report.lines : [];
    expect(lines).toContainEqual({ code: 'structureExact', object: 'Commandes' });
    expect(lines.filter((l) => l.code === 'keyNotRead' || l.code === 'structureNotRead')).toEqual([]);
  });
  it.skipIf(!present)('queries: true with the file only imports the queries read from the file itself', async () => {
    const r = await s.importAccessTables(complet, ['Clients', 'Commandes', 'Divers'], undefined, { kind: 'file' }, undefined, undefined, true);
    expect(r.ok && r.queries.map((q) => q.name).sort()).toEqual(['QParVille', 'QTotaux']);
    expect(s.listObjects('query').map((o) => o.name)).toEqual(['QParVille', 'QTotaux']);
  });
  it('queries: true with the file only, the tracked file: QTotaux is saved and reads as Access wrote it', async () => {
    const r = await s.importAccessTables(access, ['Clients', 'Commandes'], undefined, { kind: 'file' }, undefined, undefined, true);
    expect(r.ok && r.queries).toEqual([{ name: 'QTotaux', remote: 'QTotaux' }]);
    expect(r.ok && r.report.lines.filter((l) => l.object === 'QTotaux')).toEqual([{ code: 'queryImported', object: 'QTotaux' }]);
  });
  it('designs and macros with the file only: the forms and reports of Ventes.mdb are read from the file itself', async () => {
    const mdb = join(dir, 'Ventes.mdb');
    copyFileSync(fixture('Ventes.mdb'), mdb);
    const r = await s.importAccessTables(mdb, ['Clients'], undefined, { kind: 'file' }, undefined, undefined, true, true, undefined, true);
    expect(r.ok && [r.forms.length, r.reports.length]).toEqual([2, 1]);
    expect([s.listObjects('form').length, s.listObjects('report').length]).toEqual([2, 1]);
    const lines = r.ok ? r.report.lines : [];
    expect(lines.filter((l) => /Only$|^no[A-Z]/.test(l.code))).toEqual([]); // no kind of object is left out
    expect(lines.filter((l) => l.code === 'vbaSkipped' || l.reason === 'unreadable')).toEqual([]); // a file without VBA has no line about it, and none speaks of an export folder
  });
  it.skipIf(!present)('without the flag nothing changes', async () => {
    const r = await s.importAccessTables(complet, ['Clients'], undefined, { kind: 'folder', dir: FIXTURE });
    expect(r.ok && r.report.lines.at(-1)).toEqual({ code: 'tablesOnly' });
  });
  it('an export folder that lacks AppendOnly gets it from the own properties of the file, read once; the file alone reads once too', async () => {
    const folder = join(dir, 'export');
    fs.cpSync(join(__dirname, '../../tests/fixtures/access/Ventes-complet.export'), folder, { recursive: true });
    const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8').replace(/^﻿/, ''));
    writeFileSync(join(folder, 'manifest.json'), JSON.stringify({ ...manifest, source: 'Ventes.accdb' }));
    const real = JSON.parse(readFileSync(join(folder, 'structure.json'), 'utf8').replace(/^﻿/, '')) as { tables: { name: string; fields: { name: string; props?: Record<string, unknown> }[] }[] };
    fileStructure = () => ({ ...real, tables: real.tables.map((t) => ({ ...t, fields: t.fields.map((x) => ({ ...x, props: { ...x.props, ...(t.name === 'Clients' && x.name === 'Remarque' ? { AppendOnly: true } : {}) } })) })) }).tables;
    try {
      structureReads.mockClear();
      const r = await s.importAccessTables(access, ['Clients'], undefined, { kind: 'folder', dir: folder });
      expect(r.ok).toBe(true);
      expect(s.tableDesign('Clients').fields.find((x) => x.name === 'Remarque')!.props.appendOnly).toBe(true);
      expect(structureReads).toHaveBeenCalledTimes(1);
      structureReads.mockClear();
      await s.importAccessTables(access, ['Commandes'], undefined);   // no structure source: the file alone, still one read
      expect(structureReads).toHaveBeenCalledTimes(1);
    } finally { fileStructure = null; }
  });
  it('kind access without Access: failure noAccess, nothing created, no temporary folder', async () => {
    noAccess = true;
    const before = tableNames();
    const tmps = () => readdirSync(os.tmpdir()).filter((n) => n.startsWith('basecraft-export-'));
    const left = tmps();
    expect(await s.importAccessTables(access, ['Clients'], undefined, { kind: 'access' }, undefined, 'script.ps1')).toEqual({ ok: false, reason: 'export', failure: 'noAccess' });
    expect(tableNames()).toEqual(before);
    expect(tmps()).toEqual(left);
  });
});

const lk = () => (s as unknown as { links: { accessReader: (p: string) => { r: import('mdb-reader').default; jet3: boolean } } }).links;

describe('a base already trusted imports ODBC links of an Access file', () => {
  // the file's MSysObjects gets one Type 4 row (no ODBC driver, no server: the rows only)
  const withOdbc = (connect: string) => {
    const real = lk().accessReader.bind(lk());
    vi.spyOn(lk(), 'accessReader').mockImplementation((p: string) => {
      const x = real(p);
      const rows = [{ Name: 'Remote', Type: 4, Database: '', ForeignName: 'dbo.T', Connect: connect }];
      const r = new Proxy(x.r, { get: (t, k) => { const v = Reflect.get(t, k, t); return k === 'getTable' ? (n: string) => (n === 'MSysObjects' ? { getData: () => rows } : t.getTable(n)) : typeof v === 'function' ? v.bind(t) : v; } });
      return { ...x, r };
    });
  };
  const trusted = () => (s as unknown as { trusted: boolean }).trusted;
  it('a no-user source is never connectable by the trusted base: the flag is off when the import returns', async () => {
    s.setContentEnabled(s.activeContent().fingerprint, true);
    withOdbc('ODBC;DSN=Srv;');
    const r = await s.importAccessTables(access, [], undefined, undefined, undefined, undefined, false, false, true);
    expect(r.ok && r.links.map((l) => l.name)).toEqual(['Remote']);
    expect(trusted()).toBe(false);
  });
  const run = (tick: (p: unknown) => Promise<void>) => s.importAccessTables(access, ['Clients'], tick as never, undefined, undefined, undefined, false, false, true);
  it('the flag is off during the import (seen from the progress tick) only when a no-user ODBC table will be linked', async () => {
    s.setContentEnabled(s.activeContent().fingerprint, true);
    withOdbc('ODBC;DSN=Srv;');
    const seen: boolean[] = [];
    await run(async () => { seen.push(trusted()); });
    expect(seen.length).toBeGreaterThan(0); expect(seen.every((x) => x === false)).toBe(true);
  });
  it('no flag change when the file holds no ODBC table, or only one with a user, or a refused one', async () => {
    for (const c of [null, 'ODBC;DSN=Srv;UID=ann', 'ODBC;FILEDSN=x']) {
      vi.restoreAllMocks();
      s.setContentEnabled(s.activeContent().fingerprint, true);
      if (c) withOdbc(c);
      const seen: boolean[] = [];
      await run(async () => { seen.push(trusted()); });
      expect(seen.length).toBeGreaterThan(0); expect(seen.every((x) => x === true)).toBe(true);
      expect(trusted()).toBe(true);
    }
  });
  it('after an exception, or a cancel, the trust is back (nothing was added)', async () => {
    s.setContentEnabled(s.activeContent().fingerprint, true);
    withOdbc('ODBC;DSN=Srv;');
    await expect(run(async () => { throw new Error('boom'); })).rejects.toThrow();
    expect(trusted()).toBe(true);
    const r = await run(async () => { s.interrupt(); });
    expect(r).toEqual({ ok: false, reason: 'cancelled' });
    expect(trusted()).toBe(true);
  });
  it('an Enable Content clicked during the import is not overwritten', async () => {
    s.setContentEnabled(null, false);
    withOdbc('ODBC;DSN=Srv;');
    await expect(run(async () => { s.setContentEnabled(s.activeContent().fingerprint, true); throw new Error('boom'); })).rejects.toThrow();
    expect(trusted()).toBe(true);
  });
  it('a source with a user, or an import that links nothing, leaves the trust as it was', async () => {
    s.setContentEnabled(s.activeContent().fingerprint, true);
    withOdbc('ODBC;DSN=Srv;UID=ann;');
    await s.importAccessTables(access, [], undefined, undefined, undefined, undefined, false, false, true);
    expect(trusted()).toBe(true);
  });
});

describe('no password of an Access file reaches the base, the report or an error', () => {
  const secrets = ['sEcret-1', 'sEcret-2', 'sEcret-3', 'sEcret-4', 'sEcret-5', 'sEcret-6', 'sEcret-7', 'sEcret-8', 'sEcret-9'];
  it('every spelling the parser knows, in linked ODBC rows, a refused one, and a back-end Connect: the base file, the report and the errors hold none', async () => {
    const real = lk().accessReader.bind(lk());
    const rows = [
      { Name: 'R1', Type: 4, ForeignName: 'dbo.A', Connect: `ODBC;DSN=S;UID=u;PWD=${secrets[0]}` },
      { Name: 'R2', Type: 4, ForeignName: 'dbo.B', Connect: `ODBC;DSN=S;UID=u;pwd=${secrets[1]}` },
      { Name: 'R3', Type: 4, ForeignName: 'dbo.C', Connect: `ODBC;DSN=S;UID=u;Password = ${secrets[2]} ` },
      { Name: 'R4', Type: 4, ForeignName: 'dbo.D', Connect: `ODBC;DSN=S;UID=u;PASSWORD={${secrets[3]};x}}y}` },
      { Name: 'R5', Type: 4, ForeignName: 'dbo.E', Connect: `ODBC;DRIVER={SQL Server};SERVER=h;PWD=${secrets[4]};PWD=${secrets[5]}` }, // duplicated: refused
      { Name: 'R6', Type: 4, ForeignName: 'dbo.F', Connect: `ODBC;FILEDSN=x;PWD=${secrets[6]}` }, // refused
      { Name: 'R7', Type: 4, ForeignName: 'dbo.G', Connect: `ODBC;DSN=S;Trusted Connection=Yes;PWD=${secrets[7]}` },
      { Name: 'Back', Type: 6, Database: 'C:\\nowhere\\Back.accdb', ForeignName: 'T', Connect: `;DATABASE=C:\\nowhere\\Back.accdb;PWD=${secrets[8]}` },
    ];
    vi.spyOn(lk(), 'accessReader').mockImplementation((p: string) => {
      const x = real(p);
      const r = new Proxy(x.r, { get: (t, k) => { const v = Reflect.get(t, k, t); return k === 'getTable' ? (n: string) => (n === 'MSysObjects' ? { getData: () => rows } : t.getTable(n)) : typeof v === 'function' ? v.bind(t) : v; } });
      return { ...x, r };
    });
    const errors: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...a) => { errors.push(a.map(String).join(' ')); });
    let result: unknown;
    try { result = await s.importAccessTables(access, [], undefined, undefined, undefined, undefined, false, false, true); } catch (e) { errors.push(String(e)); }
    spy.mockRestore();
    expect(result).toMatchObject({ ok: true });
    const linked = (result as { links: { name: string }[] }).links.map((l) => l.name);
    expect(linked).toEqual(['R1', 'R2', 'R3', 'R4', 'R7']);
    s.close(); opened.splice(opened.indexOf(s), 1);
    const bytes = readdirSync(dir).filter((n) => n.startsWith('front.basecraft')).map((n) => readFileSync(join(dir, n)).toString('latin1')).join('\0');
    const text = JSON.stringify(result) + errors.join('\n');
    for (const secret of secrets) { expect(bytes).not.toContain(secret); expect(text).not.toContain(secret); }
    expect(bytes).toContain('DSN=S'); // the check reads the real file
  });
});
