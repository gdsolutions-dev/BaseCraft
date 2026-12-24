// The battery on linked server tables (issue #8): three of its tables copied to a real SQL Server or PostgreSQL, linked in a front-end, and a few of its
// queries paged by Session.pageSource, as a datasheet does. The server is the one of the live tests (BASECRAFT_MSSQL_TEST_URL, BASECRAFT_PG_TEST_URL); the
// tables live in a database (schema) of their own, dropped at the end.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { liveParams, liveUrl, withSchema } from '../../../src/main/connectors/postgres/live';
import { mssqlLive, mssqlUrl, withDatabase } from '../../../src/main/connectors/sqlserver/live';
import { Session } from '../../../src/main/session';
import { type Col, generate } from './data';

export type Server = 'sqlserver' | 'postgresql';
export const serverUrl = (s: Server) => (s === 'sqlserver' ? mssqlUrl : liveUrl);
export const serverVariable = (s: Server) => (s === 'sqlserver' ? 'BASECRAFT_MSSQL_TEST_URL' : 'BASECRAFT_PG_TEST_URL');
const TABLES = ['Words', 'Customers', 'Orders'];
export type Page = (sql: string, req: object) => Promise<{ total: number }>;

/** Fills the server, then hands `fn` a maker of front-ends: a new one for each repetition, so none starts with a count already known. */
export async function withServer(server: Server, fn: (front: () => Promise<{ page: Page; close(): Promise<void> }>) => Promise<void>): Promise<void> {
  const pg = server === 'postgresql', id = (n: string) => (pg ? `"${n}"` : `[${n}]`);
  const type = (c: Col) => (c.type === 'shortText' ? `varchar(${c.size})` : c.type === 'dateTime' ? (pg ? 'timestamp' : 'datetime2(0)') : c.type === 'currency' ? (pg ? 'numeric(19,4)' : 'money') : c.numberSize === 'double' ? 'float' : 'int');
  const value = (v: string | number | null) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `${pg ? '' : 'N'}'${v.replace(/'/g, "''")}'`);
  const dir = mkdtempSync(join(tmpdir(), 'basecraft-battery-front-'));
  let n = 0;
  const run = async (query: (sql: string) => Promise<unknown>, params: Record<string, unknown>, login: { user: string; password: string }, at: (t: string) => string) => {
    for (const t of generate().filter((x) => TABLES.includes(x.name))) {
      await query(`CREATE TABLE ${id(t.name)} (${t.cols.map((c) => `${id(c.name)} ${type(c)}${c.type === 'autoNumber' ? ' NOT NULL PRIMARY KEY' : ' NULL'}`).join(', ')})`);
      for (let i = 0; i < t.rows.length; i += 1000) await query(`INSERT INTO ${id(t.name)} VALUES ${t.rows.slice(i, i + 1000).map((r) => `(${r.map(value).join(', ')})`).join(', ')}`);
      for (const c of t.cols) if (c.indexed) await query(`CREATE ${c.indexed === 'yesNoDuplicates' ? 'UNIQUE ' : ''}INDEX ${id(`ix_${t.name}_${c.name}`)} ON ${id(t.name)} (${id(c.name)})`);
      await query(pg ? `ANALYZE ${id(t.name)}` : `UPDATE STATISTICS ${id(t.name)}`);
    }
    await fn(async () => {
      const s = Session.create(join(dir, `front${n++}.basecraft`), { appVersion: '0.0.0', region: 'en-US', probe: { platform: 'win32', env: {}, homedir: 'C:/home', windowsDriveType: () => 3 } });
      await s.inspectServer(server, params, login.user, login.password);
      const made = await s.createServerLinks(server, params, TABLES.map(at));
      if (!made.ok) throw new Error(`links refused: ${JSON.stringify(made)}`);
      const sqlOf = (sql: string) => TABLES.reduce((q, t) => q.replaceAll(`[${t}]`, `[${at(t)}]`), sql);
      const page: Page = (sql, req) => s.pageSource({ kind: 'sql', sql: sqlOf(sql) }, req as never);
      await page('SELECT [ID] FROM [Customers] WHERE [ID] = 1', { offset: 0, limit: 1, count: false }); // connected before the first measure
      return { page, close: async () => { await s.close(); } };
    });
  };
  try {
    if (pg) await withSchema(async (c, schema) => { const { params, login } = liveParams(); await run((q) => c.query(q), { ...params }, login, (t) => `${schema}_${t}`); });
    else await withDatabase(async (c, database) => { const { params, login } = mssqlLive(); await run((q) => c.query(q), { ...params, database }, login, (t) => t); });
  } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
