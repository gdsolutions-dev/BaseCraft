import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import type MDBReader from 'mdb-reader';
import { registerFunctions, SYSTEM_DDL } from '../db/file-format';
import { activeContent } from '../db/active-content';
import { linkRows, sourceRows } from '../links/store';
import { accessLinkedTables } from './access-links';
import { linkOdbcTables, parseOdbcConnect } from './access-odbc-link';

const ok = (c: string, f: unknown = 'dbo.Customers') => { const r = parseOdbcConnect(c, f); if (!r.ok) throw new Error(`refused: ${r.reason}`); return r; };
const refused = (c: unknown, f: unknown = 'dbo.T') => { const r = parseOdbcConnect(c, f); return r.ok ? null : r.reason; };
const base = () => { const db = new DatabaseSync(':memory:'); registerFunctions(db); for (const ddl of SYSTEM_DDL) db.exec(ddl); return db; };

describe('parseOdbcConnect', () => {
  it('a DSN string: the source, the table with its schema, the user apart, no password', () => {
    const r = ok('ODBC;DSN=Sales;UID=ann;PWD=s3cret;TABLE=dbo.Customers;');
    expect(r.params).toEqual({ connection: 'DSN=Sales', user: 'ann', label: 'Sales' });
    expect(r).toMatchObject({ table: 'Customers', schema: 'dbo', description: 'Sales', password: true });
    expect(JSON.stringify(r)).not.toContain('s3cret');
  });
  it('a driver string: description is driver / server / database', () => {
    const r = ok('ODBC;DRIVER={ODBC Driver 17 for SQL Server};SERVER=srv\\inst;DATABASE=shop;Trusted_Connection=Yes;APP=Microsoft Office;', 'Orders');
    expect(r.description).toBe('ODBC Driver 17 for SQL Server / srv\\inst / shop');
    expect(r).toMatchObject({ table: 'Orders', schema: '', password: false, params: { user: '' } });
    expect(r.params.connection).toContain('DRIVER={ODBC Driver 17 for SQL Server}');
    expect(r.params.connection).toContain('Trusted_Connection=Yes');
  });
  it.each(['PWD', 'pwd', 'Pwd', 'Password', 'PASSWORD', ' pwd ', 'PWD '])('the password key %j is dropped, in any case and spacing', (k) => {
    const r = ok(`ODBC;DSN=A;${k}=top;UID=u`);
    expect(JSON.stringify(r)).not.toContain('top');
    expect(r).toMatchObject({ password: true, params: { connection: 'DSN=A', user: 'u' } });
  });
  it('spaces around keys and values, a braced password with semicolons and braces', () => {
    const r = ok('ODBC; DSN = A ; PWD = {a;b}}c;d=e} ; UID = {bob;x}');
    expect(JSON.stringify(r)).not.toMatch(/a;b|c;d/);
    expect(r.params).toMatchObject({ connection: 'DSN=A', user: 'bob;x' });
  });
  it('a semicolon inside a braced value does not split it', () => {
    const r = ok('ODBC;DRIVER={PostgreSQL Unicode};SERVER=h;DATABASE={my;db};UID=u');
    expect(r.params.connection).toContain('DATABASE={my;db}');
  });
  it('an empty password is no password', () => { expect(ok('ODBC;DSN=A;PWD=;').password).toBe(false); });
  it('Access\'s own noise (TABLE) is not kept in the connection', () => {
    expect(ok('ODBC;DSN=A;TABLE=dbo.Customers', 'dbo.Customers').params.connection).toBe('DSN=A');
  });
  it('the table comes from ForeignName, else from TABLE', () => {
    expect(ok('ODBC;DSN=A;TABLE=s.t', '')).toMatchObject({ table: 't', schema: 's' });
    expect(refused('ODBC;DSN=A', '')).toBe('odbcInvalid');
  });
  it.each([
    ['FILEDSN', 'ODBC;FILEDSN=C:\\x\\evil.dsn;'], ['SAVEFILE', 'ODBC;DSN=A;SAVEFILE=\\\\host\\s\\x.dsn'], ['DBQ', 'ODBC;DRIVER={Microsoft Excel Driver};DBQ=\\\\h\\s\\a.xls'],
    ['SSLKEY', 'ODBC;DSN=A;SSLKEY=/etc/k'], ['unknown key', 'ODBC;DSN=A;XLOAD=1'],
    ['driver path (win)', 'ODBC;DRIVER=C:\\Temp\\evil.dll;SERVER=h'], ['driver path (posix)', 'ODBC;DRIVER=/tmp/evil.so;SERVER=h'], ['driver library', 'ODBC;DRIVER={evil.dll};SERVER=h'],
    ['driver with a UNC path', 'ODBC;DRIVER=\\\\h\\s\\d.dll'], ['DSN that is a path', 'ODBC;DSN=\\\\h\\s\\x'],
    ['duplicated key', 'ODBC;DSN=A;DSN=B'], ['duplicated password', 'ODBC;DSN=A;PWD=a;Password=b'], ['duplicated user', 'ODBC;DSN=A;UID=a;User ID=b'],
  ])('refused as unsafe: %s', (_n, c) => { expect(refused(c)).toBe('odbcUnsafe'); });
  it.each([
    ['not ODBC', 'DSN=A'], ['an Access link', ';DATABASE=C:\\x.accdb'], ['no source', 'ODBC;SERVER=h'], ['both DSN and driver', 'ODBC;DSN=A;DRIVER={X}'],
    ['unterminated brace', 'ODBC;DSN=A;PWD={abc'], ['text after a brace', 'ODBC;DSN=A;UID={a}x'], ['no equal sign', 'ODBC;DSN'], ['empty key', 'ODBC;=x;DSN=A'], ['only the prefix', 'ODBC;'],
    ['a NUL', 'ODBC;DSN=A\u0000;UID=u'], ['a line break', 'ODBC;DSN=A\nB;UID=u'], ['too long', `ODBC;DSN=A;UID=${'u'.repeat(5000)}`], ['a very long value', `ODBC;DSN=${'a'.repeat(300)}`],
  ])('refused as invalid: %s', (_n, c) => { expect(refused(c)).toBe('odbcInvalid'); });
  it('not a string, or a NUL / control character in the table name', () => {
    expect(refused(null)).toBe('odbcInvalid');
    expect(refused('ODBC;DSN=A', 'dbo.T\u0000x')).toBe('odbcInvalid');
    expect(refused('ODBC;DSN=A', 'dbo.T\nDROP')).toBe('odbcInvalid');
  });
  it.each(['\\\\host\\share', '//host/share', 'np:\\\\.\\pipe\\sql', 'C:\\data\\x', 'file:x.db', 'host/inst'])('SERVER that reaches a file or a pipe by path is refused: %s', (v) => {
    expect(refused(`ODBC;DRIVER={SQL Server};SERVER={${v}};DATABASE=d`)).toBe('odbcUnsafe');
  });
  it.each(['db.example.com', 'host,1433', 'host\\instance', 'tcp:host', '10.0.0.5', '(local)', 'localhost'])('SERVER given by name passes: %s', (v) => {
    expect(ok(`ODBC;DRIVER={SQL Server};SERVER={${v}};DATABASE=d`).description).toContain(v);
  });
  it.each(['\\\\h\\s\\x.db', 'C:\\x.db', '/tmp/x.db', 'file:x.db', 'a\\b'])('DATABASE that is a path is refused: %s', (v) => {
    expect(refused(`ODBC;DRIVER={DuckDB Driver};DATABASE={${v}}`)).toBe('odbcUnsafe');
  });
  it('foreign names: dotted, bracketed and quoted names are read as the driver quotes them, the others are not linked', () => {
    expect(ok('ODBC;DSN=A', '[a.b].[c]')).toMatchObject({ schema: 'a.b', table: 'c' });
    expect(ok('ODBC;DSN=A', '"a.b"."c""d"')).toMatchObject({ schema: 'a.b', table: 'c"d' });
    expect(ok('ODBC;DSN=A', '[dbo].[Order ]]Lines]')).toMatchObject({ schema: 'dbo', table: 'Order ]Lines' });
    expect(refused('ODBC;DSN=A', 'cat.dbo.T')).toBe('odbcInvalid');
    expect(refused('ODBC;DSN=A', 'a.[b')).toBe('odbcInvalid');
    expect(refused('ODBC;DSN=A', "a'b.c")).toBe('odbcInvalid');
    expect(refused('ODBC;DSN=A', 'a..c')).toBe('odbcInvalid');
  });
  it('the description is cut, and keys are written in the spelling the driver knows', () => {
    expect(ok(`ODBC;DSN=${'x'.repeat(200)}`).description).toHaveLength(80);
    const r = ok('ODBC;DRIVER={SQL Server};SERVER=h;Trusted Connection=Yes;MARS Connection=Yes;quoted id=no');
    expect(r.params.connection).toBe('DRIVER={SQL Server};SERVER=h;Trusted_Connection=Yes;MARS_Connection=Yes;QUOTED_ID=no');
    expect(refused('ODBC;DSN=A;Integrated Security=SSPI')).toBe('odbcUnsafe');
  });
  it('MySQL OPTION and the timeouts pass when numeric; keys that carry code, paths or secrets stay refused', () => {
    expect(ok('ODBC;DRIVER={MySQL ODBC 8.0 Unicode Driver};SERVER=h;OPTION=3;LoginTimeout=5').params.connection).toContain('OPTION=3');
    expect(refused('ODBC;DSN=A;OPTION=3;ConnSettings=SET x')).toBe('odbcUnsafe');
    for (const k of ['STMT', 'INITSTMT', 'InitString', 'AttachDbFilename', 'SSLCert', 'SSLCA', 'AccessToken', 'Pass', 'Wallet_Location', 'DBQ']) expect(refused(`ODBC;DSN=A;${k}=x`)).toBe('odbcUnsafe');
    expect(refused('ODBC;DSN=A;OPTION=1;DROP')).toBe('odbcInvalid');
    expect(refused('ODBC;DSN=A;OPTION=abc')).toBe('odbcInvalid');
  });
  it('a refusal never echoes the string', () => { expect(JSON.stringify(parseOdbcConnect('ODBC;DSN=A;PWD=hunter2;FILEDSN=x', 't'))).not.toContain('hunter2'); });
  it('a long string at the limit does not hang', () => {
    const t0 = Date.now();
    parseOdbcConnect(`ODBC;${'A=1;'.repeat(1000)}`, 't');
    parseOdbcConnect(`ODBC;DSN=A;PWD={${'}}'.repeat(1900)}}`, 't');
    expect(Date.now() - t0).toBeLessThan(1000);
  });
});

const reader = (rows: object[]) => ({ getTable: () => ({ getData: () => rows }) }) as unknown as MDBReader;

describe('accessLinkedTables, Type 4 rows', () => {
  it('reads the Connect of a Type 4 row, parsed; the Connect of a Type 6 row is never kept', () => {
    const out = accessLinkedTables(reader([
      { Name: 'Customers', Type: 4, Database: '', ForeignName: 'dbo.Customers', Connect: 'ODBC;DSN=Sales;UID=ann;PWD=pw1;' },
      { Name: 'Back', Type: 6, Database: 'C:\\x\\b.accdb', ForeignName: 'T', Connect: ';DATABASE=C:\\x\\b.accdb;PWD=backpw' },
      { Name: 'Bad', Type: 4, Database: '', ForeignName: 'T', Connect: 'ODBC;FILEDSN=x' }]));
    expect(out[0]).toMatchObject({ name: 'Customers', kind: 'odbc', odbc: { ok: true, table: 'Customers', schema: 'dbo' } });
    expect(out[1]).toEqual({ name: 'Back', kind: 'access', database: 'C:\\x\\b.accdb', foreign: 'T' });
    expect(out[2]).toEqual({ name: 'Bad', kind: 'odbc', odbc: { ok: false, reason: 'odbcUnsafe' } });
    expect(JSON.stringify(out)).not.toMatch(/pw1|backpw/);
  });
});

describe('linkOdbcTables', () => {
  const parsed = (name: string, c: string, f = 'dbo.Customers') => ({ name, odbc: parseOdbcConnect(c, f) });
  it('stores a source without any password, the table under the local name, and says it in the report', () => {
    const db = base();
    const { links, lines } = linkOdbcTables(db, [parsed('Customers', 'ODBC;DSN=Sales;UID=ann;PWD=pw1'), parsed('Orders', 'ODBC;DSN=Sales;UID=ann;PWD=pw1', 'dbo.Orders')]);
    expect(links).toEqual([{ remote: 'Customers', name: 'Customers' }, { remote: 'Orders', name: 'Orders' }]);
    expect(linkRows(db).map((l) => [l.name, l.odbc])).toEqual([['Customers', { table: 'Customers', schema: 'dbo' }], ['Orders', { table: 'Orders', schema: 'dbo' }]]);
    expect(sourceRows(db)).toHaveLength(1); // the same source
    const dump = JSON.stringify(db.prepare('SELECT * FROM bc_sources').all()) + JSON.stringify(db.prepare('SELECT * FROM bc_links').all()) + JSON.stringify(lines);
    expect(dump).not.toContain('pw1');
    expect(lines.map((l) => l.code)).toEqual(['tableOdbcLinked', 'tableOdbcLinked', 'odbcLinksNote']);
    expect(lines[0]).toMatchObject({ object: 'Customers', part: 'Sales', reason: 'password' });
  });
  it('a refused string is a report line with its reason, nothing stored; a taken name is numbered', () => {
    const db = base();
    db.exec(`CREATE TABLE "Customers" (id INTEGER)`);
    const { links, lines } = linkOdbcTables(db, [parsed('Customers', 'ODBC;DSN=S'), parsed('Evil', 'ODBC;FILEDSN=x;PWD=zzz')]);
    expect(links).toEqual([{ remote: 'Customers', name: 'Customers1' }]);
    expect(lines).toContainEqual({ code: 'tableLinked', object: 'Evil', reason: 'odbcUnsafe' });
    expect(JSON.stringify(lines)).not.toContain('zzz');
    expect(linkRows(db)).toHaveLength(1);
  });
  it('nothing refused and nothing linked: no note', () => {
    expect(linkOdbcTables(base(), [parsed('E', 'junk')]).lines.map((l) => l.code)).toEqual(['tableLinked']);
  });
  it('the existing gates apply: a source with a user always asks for the login, one with none is active content', () => {
    const withUser = base(); linkOdbcTables(withUser, [parsed('A', 'ODBC;DSN=S;UID=ann;PWD=x')]);
    expect(activeContent(withUser).present).toBe(false); // the login is asked at first use: no connection without it
    const noUser = base(); linkOdbcTables(noUser, [parsed('A', 'ODBC;DSN=S;Trusted_Connection=yes')]);
    expect(activeContent(noUser).present).toBe(true); // a base nothing trusts does not connect (content not enabled)
  });
});

describe('stored label and driver spelling', () => {
  it('the label is cut and free of control characters; DRIVER is written braced, in canonical case', () => {
    expect(ok(`ODBC;DSN=${'x'.repeat(200)}`).params.label).toHaveLength(80);
    const r = ok('ODBC;driver=SQL Server;server=h');
    expect(r.params.connection).toBe('DRIVER={SQL Server};SERVER=h');
    expect(/[\u0000-\u001f]/.test(r.params.label)).toBe(false);
  });
});
