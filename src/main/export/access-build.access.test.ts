// Needs Microsoft Access (Windows) and BASECRAFT_ACCESS_TESTS=1: builds the fixture base into a real .accdb with a hidden Access,
// opens the result in a hidden Access, and reads it back with BaseCraft's own Access reader (file-only import).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { join } from 'node:path';
import { openAccess, accessDesign, loadAccessCache } from '../links/access';
import { exportToAccdb } from './access-build';
import { makeFixture, type Fixture } from './fixture';
import { createTable } from '../db/schema';
import { saveRelation } from '../db/relations';
import { localeInfo } from '../../shared/locale-format';
import { f, t } from '../../shared/test-fixtures';

const installed = process.platform === 'win32' && spawnSync('reg', ['query', 'HKCR\\Access.Application'], { stdio: 'ignore' }).status === 0 && process.env.BASECRAFT_ACCESS_TESTS === '1';
// The header Access writes before a version, compared by char codes: `[Version`, U+00A0, `: ` (fr), then the date.
const HEADER_TEXT = '[Version\u00a0: ';
const codes = (s: string): string => [...s].map((c) => c.charCodeAt(0)).join(',');   // joined: a failure prints every code
const HEADER_FR = codes(HEADER_TEXT);
const header = (s: string): string => codes(s.slice(0, HEADER_TEXT.length));
const ROOT = join(__dirname, '../../..');
const announced = new Set<number>();
afterAll(() => { for (const p of announced) try { process.kill(p); } catch { /* already gone */ } });

interface Verified { history?: string[]; tables: { name: string; rows: number | null; connect: string; fields: Record<string, unknown>[]; indexes: { name: string; primary: boolean; unique: boolean; fields: string[] }[]; validationRule: string }[]; queries: { name: string; type: number; ok: boolean; fields: number; error: string; sql: string; connect: string }[]; relations: { name: string; table: string; foreignTable: string; attributes: number; fields: string[] }[]; properties: Record<string, string>; calc: number[]; attachment: string[] }
/** The .accdb opened in a hidden Access. */
const verify = (file: string): Promise<Verified> => new Promise((done, fail) => {
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', join(ROOT, 'tests/helpers/verify-accdb.ps1'), '-Path', file], { windowsHide: true });
  let out = '';
  child.stdout.on('data', (c: Buffer) => { out += c.toString('utf8'); for (const m of out.matchAll(/started (\d+)/g)) announced.add(Number(m[1])); });
  child.on('close', () => { try { done(JSON.parse(out.split(/\r?\n/).filter((l) => l.startsWith('{'))[0]!) as Verified); } catch (e) { fail(new Error(`verify failed: ${out.slice(0, 500)}`, { cause: e })); } });
});

describe.skipIf(!installed)('export to .accdb with Access (BASECRAFT_ACCESS_TESTS=1)', () => {
  let fx: Fixture;
  let target: string;
  let v: Verified;
  const steps: string[] = [];
  let report: Awaited<ReturnType<typeof exportToAccdb>>;
  beforeAll(async () => {
    fx = makeFixture();
    target = join(fx.dir, 'out.accdb');
    report = await exportToAccdb({ db: fx.db, source: 'fixture.basecraft', target, script: join(ROOT, 'resources/access-build.ps1'), timeoutMs: 120_000, tick: (d, t) => steps.push(`${d}/${t}`) });
    v = await verify(target);
  }, 400_000);
  afterAll(() => fx?.close());

  it('built the file and reported', () => {
    expect(report).toMatchObject({ ok: true, kind: 'accdb' });
    expect(fs.existsSync(target)).toBe(true);
    expect(steps.length).toBeGreaterThan(3);
    if (report.ok) expect(report.report.lines.filter((l) => /NotExported|valuesLost/.test(l.code))).toEqual([{ code: 'linkNotExported' }].slice(1));
  });

  it('has the tables, rows, keys, indexes and relation', () => {
    const c = v.tables.find((t) => t.name === 'Customers')!;
    expect(c.rows).toBe(3);
    expect(v.tables.find((t) => t.name === 'Orders')!.rows).toBe(3);
    expect(c.indexes.find((i) => i.primary)!.fields).toEqual(['Id']);
    expect(c.indexes.find((i) => i.name === 'Code')).toMatchObject({ unique: true });
    expect(v.relations).toEqual([expect.objectContaining({ name: 'CustomersOrders', table: 'Customers', foreignTable: 'Orders', attributes: 4352, fields: ['Id>Customer'] })]);
  });

  it('has the field types and properties', () => {
    const f = Object.fromEntries(v.tables.find((t) => t.name === 'Customers')!.fields.map((x) => [x.name as string, x]));
    expect(f.Price).toMatchObject({ type: 20, Precision: '10', Scale: '2' });
    expect(f.Name).toMatchObject({ size: 30, required: true, Caption: 'Customer name', Description: 'The name', compressed: true });
    expect(f.Double).toMatchObject({ Expression: '[Qty]*2' });
    expect(f.Story).toMatchObject({ TextFormat: '1', compressed: true });
    expect(Number(f.Site!.attributes) & 32768).toBe(32768);
    expect(f.Status).toMatchObject({ RowSourceType: 'Value List', RowSource: '"new";"old";"vip"' });
    expect(f.Code).toMatchObject({ ValidationText: 'Too short' });
    expect(String(f.Code!.ValidationRule).replace(/[\s\x00]+$/, '')).toBe('Len([Code])>2');
    expect((v.tables.find((t) => t.name === 'Customers')!.fields.map((x) => x.name))).toEqual(['Id', 'Name', 'Notes', 'Story', 'Age', 'Qty', 'Big', 'Ratio', 'Weight', 'Price', 'Money', 'Born', 'Active', 'Site', 'Photo', 'Double', 'Status', 'Code']);
  });

  it('computes the calculated field and holds the attachment', () => {
    expect(v.calc).toEqual([6, 0, -10]);
    expect(v.attachment).toEqual(['hello.txt', 'txt']);
  });

  it('has queries that open, and the pass-through without a password', () => {
    for (const q of v.queries.filter((x) => x.name !== 'Remote')) expect(q, q.name).toMatchObject({ ok: true });
    expect(v.queries.map((q) => q.name).sort()).toEqual(['ActiveCustomers', 'BumpQty', 'ById', 'Cross', 'Names', 'Remote', 'TopOrders']);
    const remote = v.queries.find((q) => q.name === 'Remote')!;
    expect(remote.connect).toMatch(/^ODBC;Driver=\{PostgreSQL/);
    expect(remote.connect).not.toMatch(/PWD/i);
  });

  it('is read back by BaseCraft\'s own Access reader: same rows', () => {
    const r = openAccess(target);
    const cache = loadAccessCache(r, ['Customers', 'Orders']).db;
    const rows = cache.prepare('SELECT "Id", "Name", "Notes", "Qty", "Big", "Price", "Money", "Born", "Active", "Site", "Status", "Code" FROM "Customers" ORDER BY "Id"').all().map((x) => Object.values(x));
    expect(rows).toEqual([
      [1, 'Ann', 'line one\r\nline "two"; with ; separators', 3, 2000000000, '19.60', 12.3456, '2001-02-03 04:05:06', 1, 'https://example.com/a#https://example.com/a#', 'vip', 'A-001'],
      [2, 'Zoé "Z"', '', 0, null, null, null, '1999-12-31 00:00:00', 0, null, null, 'B-002'],
      [3, 'Éric', null, -5, -1, '0.00', 0, null, 1, '', 'new', 'C-003']]);
    expect(accessDesign(r.getTable('Customers')).design.fields.find((x) => x.name === 'Price')!.props).toMatchObject({ numberSize: 'decimal', precision: 10, scale: 2 });
  });
});

describe.skipIf(!installed)('export to .accdb: volume and links (BASECRAFT_ACCESS_TESTS=1)', () => {
  it('loads 100,000 rows quickly and creates an Access link and a PostgreSQL link without leaving the password', async () => {
    const fx = makeFixture();
    try {
      fx.db.exec('BEGIN');
      const ins = fx.db.prepare(`INSERT INTO "Orders" ("Customer","Total") VALUES (1, ?)`);
      for (let i = 0; i < 100_000; i++) ins.run(i / 4);
      fx.db.exec('COMMIT');
      const first = join(fx.dir, 'first.accdb');
      const t0 = Date.now();
      const r1 = await exportToAccdb({ db: fx.db, source: 'f', target: first, script: join(ROOT, 'resources/access-build.ps1'), timeoutMs: 300_000 });
      expect(r1.ok).toBe(true);
      expect(Date.now() - t0).toBeLessThan(240_000);
      fx.db.prepare(`INSERT INTO bc_sources (id, kind, props) VALUES ('s1','access',?), ('s2','postgresql',?)`).run(JSON.stringify({ path: first }), JSON.stringify({ host: 'localhost', port: 15439, database: 'postgres', user: 'postgres', tls: 'disable' }));
      fx.db.prepare(`INSERT INTO bc_links (name, source_id, remote_name, props) VALUES ('LinkedOrders','s1','Orders','{}')`).run();
      const pg = process.env.BASECRAFT_EXPORT_PG === '1';
      if (pg) fx.db.prepare(`INSERT INTO bc_links (name, source_id, remote_name, props) VALUES ('PgTables','s2','pg_tables','{"schema":"pg_catalog"}')`).run();
      const second = join(fx.dir, 'second.accdb');
      const r2 = await exportToAccdb({ db: fx.db, source: 'f', target: second, script: join(ROOT, 'resources/access-build.ps1'), timeoutMs: 300_000,
        opts: { credentialFor: (kind) => (kind === 'postgresql' ? { user: 'postgres', password: 'spike' } : null) } });
      expect(r2.ok).toBe(true);
      const v = await verify(second);
      expect(v.tables.find((t) => t.name === 'Orders')!.rows).toBe(100_003);
      expect(v.tables.find((t) => t.name === 'LinkedOrders')!.connect).toMatch(/^;DATABASE=/);
      if (pg) {
        const l = v.tables.find((t) => t.name === 'PgTables')!;
        expect(l.connect).toMatch(/^ODBC;Driver=\{PostgreSQL/i);
        expect(l.connect).not.toMatch(/PWD/i);
      }
    } finally { fx.close(); }
  }, 600_000);
});

describe.skipIf(!installed)('export to .accdb: empty strings and an existing target (BASECRAFT_ACCESS_TESTS=1)', () => {
  it('keeps an empty string, a real value equal to the first stand-in, and replaces the target only on success', async () => {
    const fx = makeFixture();
    try {
      fx.db.exec(`CREATE TABLE "Marks" ("Id" INTEGER PRIMARY KEY AUTOINCREMENT, "S" TEXT CHECK (length("S") <= 5))`);
      fx.db.exec(`INSERT INTO "Marks" ("S") VALUES (''), ('§'), ('ab'), (NULL)`);
      fx.db.exec(`INSERT INTO bc_fields (table_name, field_name, position, props) VALUES ('Marks','Id',0,'{"type":"autoNumber","required":false,"indexed":"yesNoDuplicates","primaryKey":true}'), ('Marks','S',1,'{"type":"shortText","size":5,"allowZeroLength":true,"required":false,"indexed":"no","primaryKey":false}')`);
      const target = join(fx.dir, 'marks.accdb');
      fs.writeFileSync(target, 'OLD');
      const r = await exportToAccdb({ db: fx.db, source: 'f', target, script: join(ROOT, 'resources/access-build.ps1'), timeoutMs: 200_000 });
      expect(r.ok).toBe(true);
      expect(fs.statSync(target).size).toBeGreaterThan(100_000);
      const cache = loadAccessCache(openAccess(target), ['Marks']).db;
      expect(cache.prepare('SELECT "S" FROM "Marks" ORDER BY "Id"').all().map((x) => (x as { S: string | null }).S)).toEqual(['', '§', 'ab', null]);
      expect(fs.readdirSync(fx.dir).filter((n) => /laccdb|\.tmp$/.test(n))).toEqual([]);
    } finally { fx.close(); }
  }, 300_000);
});

describe.skipIf(!installed)('a table related to itself (BASECRAFT_ACCESS_TESTS=1)', () => {
  it('goes out to the .accdb as one relationship of the table with itself', async () => {
    const fx = makeFixture();
    try {
      createTable(fx.db, t('Staff', [f('Id', 'autoNumber'), f('Name', 'shortText', { size: 30 }), f('Boss', 'number', { numberSize: 'longInteger' })]));
      saveRelation(fx.db, { name: 'StaffStaff', parentTable: 'Staff', parentFields: ['Id'], childTable: 'Staff', childFields: ['Boss'], enforce: true, cascadeUpdate: false, cascadeDelete: false, joinType: 1 }, null, localeInfo('en-US'));
      const target = join(fx.dir, 'self.accdb');
      const r = await exportToAccdb({ db: fx.db, source: 'fixture.basecraft', target, script: join(ROOT, 'resources/access-build.ps1'), timeoutMs: 200_000 });
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.report.lines).toContainEqual(expect.objectContaining({ code: 'relationExported', object: 'StaffStaff' }));
      const v = await verify(target);
      expect(v.relations).toContainEqual(expect.objectContaining({ name: 'StaffStaff', table: 'Staff', foreignTable: 'Staff', fields: ['Id>Boss'] }));
    } finally { fx.close(); }
  }, 400_000);
});

describe.skipIf(!installed)('an Append Only field (BASECRAFT_ACCESS_TESTS=1)', () => {
  it('goes out with AppendOnly on and the current value as one version per row', async () => {
    const fx = makeFixture();
    try {
      createTable(fx.db, t('Journal', [f('Id', 'autoNumber'), f('Note', 'longText', { appendOnly: true })]));
      fx.db.exec(`INSERT INTO "Journal" ("Note") VALUES ('first'), (''), (NULL)`);
      fx.db.exec(`CREATE TABLE IF NOT EXISTS bc_history (id INTEGER PRIMARY KEY AUTOINCREMENT, tbl TEXT NOT NULL, fld TEXT NOT NULL, k TEXT NOT NULL, at TEXT NOT NULL, v TEXT NOT NULL)`);
      fx.db.exec(`INSERT INTO bc_history (tbl, fld, k, at, v) VALUES ('Journal','Note','[1]','2020-01-01 00:00:00','first')`);
      const target = join(fx.dir, 'journal.accdb');
      const r = await exportToAccdb({ db: fx.db, source: 'f', target, script: join(ROOT, 'resources/access-build.ps1'), timeoutMs: 200_000 });
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.report.lines).toContainEqual({ code: 'historyDatesNotCarried', object: 'Journal', n: 1 });
      if (r.ok) expect(r.report.lines).toContainEqual({ code: 'valuesLost', object: 'Journal', part: 'Note', reason: 'emptyString' });   // an empty string would be saved as a version of its stand-in
      const v = await verify(target);
      expect(v.tables.find((x) => x.name === 'Journal')!.fields.find((x) => x.name === 'Note')).toMatchObject({ AppendOnly: 'True' });
      expect(header(v.history![0]!)).toEqual(HEADER_FR);
      expect(v.history![0]).toMatch(/\] first$/);
      expect(header(v.history![1]!)).toEqual(HEADER_FR);   // the load gives every row one version, an empty one too
      expect(header(v.history![2]!)).toEqual(HEADER_FR);
      expect(v.history!.slice(1).every((x) => x.endsWith('] '))).toBe(true);
    } finally { fx.close(); }
  }, 400_000);
});
