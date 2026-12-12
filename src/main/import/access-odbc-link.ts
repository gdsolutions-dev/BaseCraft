// Access import: a table the Access file links by ODBC (MSysObjects Type 4) becomes a BaseCraft ODBC link to the same source table.
// The Connect string is written by the file's author: it is parsed here, never passed on as is. Nothing is contacted by the import.
// The password it may hold is dropped at once (never stored, reported or logged); the user name goes to the link's source as the
// link dialog's own does, so the existing gates apply unchanged (a source with a user asks for the login at first use; one with no
// user is active content, which a base nothing trusts does not run). A string that holds anything outside the whitelist is refused.
import type { DatabaseSync } from 'node:sqlite';
import type { ReportLine } from '../../shared/access-import';
import { MAX_ODBC } from '../../shared/odbc';
import { uniqueName } from '../../shared/import-text';
import { listObjects } from '../db/objects';
import { danglingNames, listTables } from '../db/schema';
import { addOdbcLinks, linkRows } from '../links/store';
import { odbcLabel, value } from './odbc';

export type OdbcLinkRefusal = 'odbcInvalid' | 'odbcUnsafe';
/** A linked table read from MSysObjects: no secret survives in it. */
export type OdbcLinkParse =
  | { ok: true; params: { connection: string; user: string; label: string }; table: string; schema: string; description: string; password: boolean }
  | { ok: false; reason: OdbcLinkRefusal };

// The attributes a connection string of a file may carry (spaces and underscores ignored, case ignored). Anything else (FILEDSN, SAVEFILE,
// DBQ, SSLKEY... all file paths or ways to load code) is refused.
const CANON: Record<string, string> = { USERID: 'UID', USERNAME: 'UID', USER: 'UID', PASSWORD: 'PWD', DB: 'DATABASE', HOST: 'SERVER', SERVERNAME: 'SERVER' };
// The spelling written to the stored string, whatever the file's (`Trusted Connection` becomes `Trusted_Connection`). Common driver keys left out on purpose:
// FILEDSN, SAVEFILE, DBQ, AttachDbFilename, SSLKEY / SSLCERT / SSLCA (paths), InitString / STMT / INITSTMT / ConnSettings (SQL run at connect), Extended
// Properties, Driver-less file keys, Pass / Token / AccessToken (secrets), Integrated Security (not an ODBC key), Oracle wallet keys.
const SPELL: Record<string, string> = { DSN: 'DSN', DRIVER: 'DRIVER', SERVER: 'SERVER', PORT: 'PORT', DATABASE: 'DATABASE', TRUSTEDCONNECTION: 'Trusted_Connection', ENCRYPT: 'Encrypt',
  TRUSTSERVERCERTIFICATE: 'TrustServerCertificate', SSLMODE: 'SSLMode', APP: 'APP', WSID: 'WSID', LANGUAGE: 'Language', QUOTEDID: 'QUOTED_ID', ANSINPW: 'AnsiNPW', CHARSET: 'Charset',
  APPLICATIONINTENT: 'ApplicationIntent', MULTISUBNETFAILOVER: 'MultiSubnetFailover', MARSCONNECTION: 'MARS_Connection', AUTHENTICATION: 'Authentication', OPTION: 'OPTION', LOGINTIMEOUT: 'LoginTimeout' };
const ALLOWED = new Set([...Object.keys(SPELL), 'UID', 'PWD', 'TABLE']);
const NUMERIC = new Set(['PORT', 'OPTION', 'LOGINTIMEOUT']);
/** A value that reaches a file or a host by path (UNC, drive, file:, named pipe) rather than by name. */
const PATHLIKE_SERVER = /^(\\|np:|file:|[A-Za-z]:[\\/])|\//i; // a UNC path, a pipe, a drive path, a slash (host\instance and host,port pass)
const PATHLIKE_DATABASE = /[\\/]|^file:|^[A-Za-z]:/i;
const MAX_VALUE = 256;
const CONTROL = /[\u0000-\u001f\u007f]/;
const CONTROL_G = /[\u0000-\u001f\u007f]/g;

/** `key=value` pairs of a connection string (values braced with `}}` for `}`), or null when it is malformed. */
function pairs(s: string): [string, string][] | null {
  const out: [string, string][] = [];
  const n = s.length;
  let i = 0;
  while (i < n) {
    while (i < n && (s[i] === ';' || /\s/.test(s[i]!))) i++;
    if (i >= n) break;
    const eq = s.indexOf('=', i), semi = s.indexOf(';', i);
    if (eq < 0 || (semi >= 0 && semi < eq)) return null;
    const key = s.slice(i, eq).trim();
    if (!/^[A-Za-z][A-Za-z0-9_ ]*$/.test(key)) return null;
    i = eq + 1;
    while (i < n && /\s/.test(s[i]!)) i++;
    let val = '';
    if (s[i] === '{') {
      let j = i + 1;
      for (;;) {
        if (j >= n) return null;
        if (s[j] === '}') { if (s[j + 1] === '}') { val += '}'; j += 2; continue; } break; }
        val += s[j++];
      }
      i = j + 1;
      while (i < n && /\s/.test(s[i]!)) i++;
      if (i < n && s[i] !== ';') return null;
    } else {
      const e = s.indexOf(';', i), end = e < 0 ? n : e;
      val = s.slice(i, end).trim();
      i = end;
    }
    out.push([key, val]);
  }
  return out;
}

/** The identifiers of a (possibly quoted) dotted name: `dbo.T`, `[a.b].[c]`, `"a.b"."c"`; null when it is not one of these. */
function identifiers(s: string): string[] | null {
  const out: string[] = [];
  let i = 0;
  for (;;) {
    let id = '';
    const q = s[i] === '[' ? ']' : s[i] === '"' ? '"' : '';
    if (q) {
      i++;
      for (;;) { if (i >= s.length) return null; if (s[i] === q) { if (s[i + 1] === q) { id += q; i += 2; continue; } i++; break; } id += s[i++]; }
    } else {
      const e = s.indexOf('.', i), end = e < 0 ? s.length : e;
      id = s.slice(i, end); i = end;
      if (/[\[\]"`']/.test(id)) return null;
    }
    out.push(id);
    if (i >= s.length) return out;
    if (s[i] !== '.') return null;
    i++;
  }
}

/** The connection string and the foreign name of a linked table, as the link dialog would take them. Never throws, never echoes a value. */
export function parseOdbcConnect(connect: unknown, foreign: unknown): OdbcLinkParse {
  const bad = (reason: OdbcLinkRefusal): OdbcLinkParse => ({ ok: false, reason });
  if (typeof connect !== 'string' || connect.length > MAX_ODBC.connection || connect.includes('\u0000')) return bad('odbcInvalid');
  const m = /^\s*ODBC\s*;/i.exec(connect);
  if (!m) return bad('odbcInvalid');
  const list = pairs(connect.slice(m[0].length));
  if (!list || list.length === 0) return bad('odbcInvalid');
  const seen = new Set<string>();
  const kept: [string, string][] = [];
  let user = '', password = false, tableAttr = '', dsn = '', driver = '', server = '', database = '';
  for (const [key, val] of list) {
    const norm = key.toUpperCase().replace(/[ _]/g, '');
    const k = CANON[norm] ?? norm;
    if (!ALLOWED.has(k)) return bad('odbcUnsafe');
    if (seen.has(k)) return bad('odbcUnsafe'); // two values for one attribute: which one a driver takes is its own affair
    seen.add(k);
    if (CONTROL.test(val) || val.length > (k === 'PWD' ? MAX_ODBC.password : MAX_VALUE)) return bad('odbcInvalid');
    if (k === 'PWD') { password = val !== ''; continue; }
    if (k === 'UID') { user = val; continue; }
    if (k === 'TABLE') { tableAttr = val; continue; }
    if (NUMERIC.has(k) && !/^[0-9]{1,10}$/.test(val)) return bad('odbcInvalid');
    if ((k === 'SERVER' && PATHLIKE_SERVER.test(val)) || (k === 'DATABASE' && PATHLIKE_DATABASE.test(val))) return bad('odbcUnsafe');
    if (k === 'DSN') dsn = val;
    if (k === 'DRIVER') driver = val;
    if (k === 'SERVER') server = val;
    if (k === 'DATABASE') database = val;
    kept.push([SPELL[k]!, val]);
  }
  if ((dsn === '') === (driver === '')) return bad('odbcInvalid'); // one of a DSN and a driver
  // a driver is named, never a file: no path, no library
  if (driver !== '' && (!/^[A-Za-z0-9][A-Za-z0-9 ._()+-]*$/.test(driver) || /\.(dll|so|dylib|exe|drv|ocx)$/i.test(driver))) return bad('odbcUnsafe');
  if (dsn !== '' && /[\\/]/.test(dsn)) return bad('odbcUnsafe');
  if (user.length > MAX_ODBC.user) return bad('odbcInvalid');
  const full = typeof foreign === 'string' && foreign !== '' ? foreign : tableAttr;
  if (full === '' || full.length > 512 || CONTROL.test(full)) return bad('odbcInvalid');
  const names = identifiers(full);
  if (!names || names.length > 2 || names.some((x) => x === '')) return bad('odbcInvalid'); // a name the driver quotes in a way not understood, or catalog.schema.table: not linked
  const table = names[names.length - 1]!, schema = names.length === 2 ? names[0]! : '';
  const connection = kept.map(([k, v]) => `${k}=${k.toUpperCase() === 'DRIVER' ? `{${v}}` : value(v)}`).join(';');
  if (connection.length > MAX_ODBC.connection) return bad('odbcInvalid');
  const description = (dsn !== '' ? dsn : [driver, server, database].filter(Boolean).join(' / ')).slice(0, 80);
  return { ok: true, params: { connection, user, label: (dsn !== '' ? dsn : odbcLabel({ dsn: '', connection, user: '', password: '' })).replace(CONTROL_G, ' ').slice(0, 80) }, table, schema, description, password };
}

/** Links the ODBC tables of `linked` (already parsed). Creates link definitions only: no connection, so no table is checked and no login asked
 *  here; the first use asks, through the login dialog. The report lines carry the source's description, never a secret. */
export function linkOdbcTables(front: DatabaseSync, linked: { name: string; odbc: OdbcLinkParse }[]): { links: { remote: string; name: string }[]; lines: ReportLine[] } {
  const taken = [...listTables(front).map((t) => t.name), ...listObjects(front, 'query').map((o) => o.name), ...linkRows(front).map((l) => l.name), ...danglingNames(front)];
  const links: { remote: string; name: string }[] = [], lines: ReportLine[] = [];
  for (const { name: remote, odbc } of linked) {
    if (!odbc.ok) { lines.push({ code: 'tableLinked', object: remote, reason: odbc.reason }); continue; }
    const name = uniqueName(remote.normalize('NFC'), taken);
    taken.push(name);
    addOdbcLinks(front, odbc.params, [{ name, table: odbc.table, schema: odbc.schema }]);
    links.push({ remote, name });
    lines.push({ code: 'tableOdbcLinked', object: name, part: odbc.description, ...(odbc.password ? { reason: 'password' } : {}) });
  }
  if (links.length) lines.push({ code: 'odbcLinksNote' });
  return { links, lines };
}
