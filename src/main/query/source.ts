// Record sources of kind `query` and `sql` (contract A3/A4/A5, section 1.2): describe, pages, and the save check of a query.
// Path of every run: parseSql -> bindQuery -> compileSelect -> authorizedPrepare; the user's SQL never reaches SQLite.
import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { coerce, type CellInput, type SqlValue } from '../../shared/coerce';
import { listScope, SQL_FUNCTIONS, type SqlFragment } from '../../shared/expr/sql';
import { defaultProps, quoteIdent, sameName, type TableDesign } from '../../shared/field-types';
import type { LocaleInfo } from '../../shared/locale-format';
import { isSelectBody, type Query } from '../../shared/query/ast';
import { bindQuery, isMixed, LOCAL_SOURCE, QueryBindError, toSourceInfo, type BoundQuery, type QueryCatalog } from '../../shared/query/bind';
import { ExprSyntaxError, type Expr } from '../../shared/expr/ast';
import { invalidQueryError, isSqlSource, parseQueryDefinition, passThroughOf } from '../../shared/query/definition';
import { parseSql } from '../../shared/query/sql-parser';
import type { RecordSourceRef, SourceField, SourceInfo, SourcePage, SourcePageRequest } from '../../shared/record-source';
import type { FieldFilter } from '../../shared/api';
import { aggregateRun } from '../db/aggregate';
import { sortKeysUsable, topCut } from '../db/sort-keys';
import { compileFilter } from '../db/filter';
import { getObject } from '../db/objects';
import { multiFieldsOf, multiFilterOn } from '../db/multi-columns';
import { fillMulti } from './multi-read';
import { hasRealRowid, isTableName, listTables, systemTableDesign, tableDesign } from '../db/schema';
import { authorizedPrepare, queryError } from './authorizer';
import { findLink } from '../links/store';
import { compileSelect, keepsRowidOrder, keyDirection, orderKeyParts, orderKeys, stuckNesting, type CompiledSelect } from './compile';
import { expandCrosstab } from './crosstab';
import { probeNow } from './domain';   // also gives every connection its domain functions (DLookup, DCount…)
import { scopeOf } from './scope';

import type { QueryRef } from '../../shared/api';
import type { RemoteTable, ServerKind } from '../connectors/connector';
import { CONNECTORS, type ConnectorRegistry } from '../connectors/registry';

export type { QueryRef };
/** A long pass over a query: the count over its rows, the build of a snapshot, the build of the keys of its rows. */
export type QueryPass = 'count' | 'snapshot' | 'keys';
export interface QueryCtx {
  info: LocaleInfo; writeSeq: () => number /* moves on every write (Session.writeDb) */;
  /** Called just before a long pass starts (not for a page, nor a count read from the keys or the cache); the function it returns is called when the pass ends, even when it throws (a status bar). */
  onPass?: (kind: QueryPass) => (() => void) | void;
}

/** SQL of a stored query; a definition that no longer reads names its query: `bc:invalidQuery|storedQuery|<name>`. */
function storedSql(o: { name: string; definition: unknown }): string {
  if (passThroughOf(o.definition)) throw new QueryBindError('passThroughAsSource', o.name); // C6 R9
  try {
    return parseQueryDefinition(o.definition).sql;
  } catch (e) {
    const syntax = e instanceof Error && e.cause instanceof ExprSyntaxError ? e.cause : e;   // parseQueryDefinition wraps the parse error
    const fn = syntax instanceof ExprSyntaxError && syntax.code === 'unknownFunction' ? syntax.fn : undefined;   // R6: the renderer tells a Python function from a typo
    throw new Error(fn ? `bc:invalidQuery|unknownFunction|${o.name}|${fn}` : `bc:invalidQuery|storedQuery|${o.name}`, { cause: e });
  }
}

/** The first table of `source` that `b` reads, subqueries and saved queries included. */
export function tableOfSource(b: BoundQuery, source: string): string | undefined {
  for (const s of b.sources) {
    if (s.kind === 'table' && s.source === source) return s.name;
    const inner = s.inner && tableOfSource(s.inner, source);
    if (inner) return inner;
  }
  return undefined;
}

/** Tables (their design), then saved queries (their SQL), as bindQuery looks names up. */
export function queryCatalog(db: DatabaseSync): QueryCatalog {
  return {
    table: (name) => (isTableName(db, name) ? tableDesign(db, name) : systemTableDesign(db, name)),
    multi: (name) => (isTableName(db, name) ? multiFieldsOf(db, name) : []),
    query: (name) => {
      const o = getObject(db, 'query', name);
      return o && storedSql(o);
    },
  };
}

/** Where queries bind and run (C1 R10): the front-end holds the saved queries, `catalog` finds tables (local or linked) and
 *  their source, and a bound query runs on `dbOf(b.source, write)`. A bare DatabaseSync is all of these at once. */
/** `writable`: false when the source is read-only (a link whose file another session holds); absent, every source is.
 *  `remote`: a server source (C4), its kind and its linked tables by link name; undefined for the front-end or a file. */
export interface QueryConn {
  front: DatabaseSync; catalog: QueryCatalog; dbOf(source: string, write: boolean): DatabaseSync; writable?(source: string): boolean;
  /** `source` is a linked BaseCraft or SQLite file with its own connection (not an in-memory copy of Access, text, Excel or ODBC rows, not a server): what it holds changes only by a write,
   *  through this session (writeSeq follows it) or another connection (PRAGMA data_version), so what is kept of its rows is kept as a local table's. */
  linkedFile?(source: string): boolean;
  remote?(source: string): { kind: ServerKind; table(name: string): RemoteTable } | undefined;
}
export type QueryDb = DatabaseSync | QueryConn;
export const queryConn = (x: QueryDb): QueryConn => ('front' in x ? x : { front: x, catalog: queryCatalog(x), dbOf: () => x });

/** A parse error as `bc:invalidQuery|<code>|<position>`. */
function parse(sql: string): Query {
  try {
    return parseSql(sql);
  } catch (e) {
    throw invalidQueryError(e) ?? e;
  }
}

/**
 * The bound SELECT or UNION of `ref` (with `action`: the bound action query, bc:invalidArgument for a SELECT or UNION). bc:notFound (saved query missing), bc:notFound|unknownSource|<name> (a table or query it
 * names is missing: contract 1.2), bc:invalidQuery|…, bc:notSelectQuery, bc:queryBind|…. A key table without a real rowid
 * (WITHOUT ROWID, a field named rowid: adopted tables), or a joined table without one, makes the query read-only, as its table datasheet refuses it.
 * On a server source (C4 R9): a Make-Table from it writes a front-end table (batch 20); updatable only when
 * every table it writes (C5 R16: the key table and the 'one' tables) has a key, on a writable source.
 */
export function resolve(x: QueryDb, ref: QueryRef, action = false): BoundQuery {
  const c = queryConn(x);
  let q: Query;
  let self: string | undefined;
  if (ref.kind === 'query') {
    const o = getObject(c.front, 'query', ref.name);
    if (!o) throw new Error('bc:notFound');
    self = o.name;
    q = parse(storedSql(o));
  } else q = parse(ref.sql);
  if (isSelectBody(q) === action) throw new Error(action ? 'bc:invalidArgument' : 'bc:notSelectQuery');
  let bound: BoundQuery;
  try {
    bound = bindQuery(q, c.catalog, self);
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('bc:queryBind|unknownSource|')) throw new Error(e.message.replace('bc:queryBind', 'bc:notFound'), { cause: e });
    throw e;
  }
  // every table written (B4: the key table and the 'one' tables) is located by its rowid
  const written = bound.writePlan?.map((w) => w.table) ?? [bound.keyTable!];
  // the same tables by their names in the file (a link renamed here is the file's table of another name)
  const inFile = bound.writePlan?.map((w) => bound.writeLevel?.sources.find((s) => s.alias === w.alias)?.design?.name ?? w.table) ?? [bound.keySql ?? bound.keyTable!];
  const server = c.remote?.(bound.source);
  if (server) {
    if (bound.updatable && (!written.every((t) => server.table(t).key.length) || c.writable?.(bound.source) === false)) bound.updatable = false;
  } else if (bound.updatable && isMixed(bound.source)) {
    // over several sources (measured in Access: both sides can be edited): each table is written through the write layer of the source it belongs to
    // (never a server table: it stays read only, as a layout whose table cannot be written, never by guess)
    const plan = bound.writePlan!;
    const sources = plan.map((w) => bound.writeLevel!.sources.find((s) => s.alias === w.alias)?.source ?? bound.source);
    bound.updatable = sources.every((src, i) => !c.remote?.(src) && c.writable?.(src) !== false && ((): boolean => {
      const db = c.dbOf(src, false);
      return hasRealRowid(db, tableDesign(db, inFile[i]!));
    })());
  } else if (bound.updatable) {
    const db = c.dbOf(bound.source, false); // where its tables are
    if (!inFile.every((t) => hasRealRowid(db, tableDesign(db, t))) || c.writable?.(bound.source) === false) bound.updatable = false;
  }
  // a FROM that still nests joins to the right twice (SQLite gives its tables no rowid, however it is written): read only, as Access opens a recordset it cannot update
  const body = bound.query.body, bsel = body.k === 'select' ? bound.selects.get(body) : undefined;
  if (bound.updatable && body.k === 'select' && bsel && stuckNesting(bound, bsel, body.from)) bound.updatable = false;
  return bound;
}

/** A crosstab (B4 R11): its IN headings; else those of the data, with `params` when it has parameters — without them, its
 *  row columns only and `crosstab.headings` 'needsParameters'. `params`: as a page's, converted in the region. */
export function describeQuerySource(x: QueryDb, ref: QueryRef, info: LocaleInfo, params?: Record<string, CellInput>, b = resolve(x, ref)): SourceInfo {
  if (!b.crosstab) return toSourceInfo(b);
  if (b.crosstab.headings === 'fixed') return toSourceInfo(expandCrosstab(x, b, {}, info)); // IN: no value needed
  if (b.params.length && !params) return { ...toSourceInfo(b), crosstab: { headings: 'needsParameters' } };
  return toSourceInfo(expandCrosstab(x, b, paramValues(b, params ?? {}, info), info));
}

/** Each parameter's value, converted in the region as its type stores it. bc:missingParameter||<name>, bc:invalidParameter|<FieldErrorCode>|<name>. */
export function paramValues(b: BoundQuery, input: Record<string, CellInput>, info: LocaleInfo): Record<string, SqlValue> {
  const out: Record<string, SqlValue> = {};
  for (const p of b.params) {
    const key = Object.keys(input).find((k) => sameName(k, p.name));
    if (key === undefined) throw new Error(`bc:missingParameter||${p.name}`);
    const r = coerce({ name: p.name, props: p.props ?? defaultProps('shortText') }, input[key], info);
    if (!r.ok) throw new Error(`bc:invalidParameter|${r.error}|${p.name}`);
    out[p.name] = r.value;
  }
  return out;
}

/** The compiler's probe on `db` (compile.ts, cond): the rows a one-table SELECT returns, at most `limit`, only if SQLite answers it through an index (a scan would read the table
 *  for nothing); undefined for anything else (a busy or read-only file, an error): the compiler then keeps its plain form. Its own statement: no transaction; prepared under the authorizer like every statement. */
export const probeOf = (db: DatabaseSync) => (select: SqlFragment, limit: number): number | undefined => {
  // never wait: a linked file another workstation is writing answers « busy » at once (its connection waits 5 s by default), and the compiler keeps its plain form
  let wait: number | undefined;
  try {
    wait = Number((db.prepare('PRAGMA busy_timeout').get() as { timeout: number }).timeout);
    db.exec('PRAGMA busy_timeout=0');
    if ((authorizedPrepare(db, `EXPLAIN QUERY PLAN ${select.sql}`).all(...select.params) as { detail: string }[]).some((r) => r.detail.startsWith('SCAN'))) return undefined;
    return Number((authorizedPrepare(db, `SELECT count(*) AS n FROM (${select.sql} LIMIT ${limit})`).get(...select.params) as { n: number }).n);
  } catch { return undefined; } finally {
    if (wait !== undefined) try { db.exec(`PRAGMA busy_timeout=${wait}`); } catch { /* the connection is gone */ }
  }
};

/** `db`: the connection the query runs on, given only by a page of a local source or of a linked BaseCraft / SQLite file with its own connection (never an in-memory copy, nor a mixed query) (the compiler's probe: no other caller has it). `answerIgnoresOrder`: the count of a page (see compile.ts). */
export function compile(b: BoundQuery, values: Record<string, SqlValue>, info: LocaleInfo, db?: DatabaseSync, answerIgnoresOrder = false, tick: boolean | 'each' = false, reverse = false, wide = false): CompiledSelect {
  try {
    return compileSelect(b, values, { locale: info.locale, probe: db && probeOf(db), ...(wide && { wide }), ...(db && { served: { usable: (t: string, f: string) => sortKeysUsable(db, t, f), cut: (t: string, f: string, d: 'asc' | 'desc', n: number) => topCut(db, t, f, d, n) } }), ...(answerIgnoresOrder && { answerIgnoresOrder }), ...(tick && { tick }), ...(reverse && { reverse }) });
  } catch (e) {
    throw invalidQueryError(e, false) ?? e; // tooComplex
  }
}

/** Runs a statement prepared under the authorizer (`temp`: the snapshot it may read); a SQLite limit met while it runs is a
 *  typed error too. */
export function run(db: DatabaseSync, sql: string, params: SqlValue[], temp?: string): SqlValue[][] {
  probeNow(db);   // a query starting to run: its domain functions look for another connection's last commit first
  const stmt = authorizedPrepare(db, sql, temp);
  stmt.setReturnArrays(true);
  try {
    return listScope(() => stmt.all(...params)) as unknown as SqlValue[][];
  } catch (e) {
    throw queryError(e);
  }
}

/**
 * Whether the native criterion `e` on the output column `name` may use an index of that column without changing the order of the rows of `b` (the order a derived table
 * of the query read alone gives, which is 0.9.2's: every other criterion carries a unary plus, FilterOptions.noIndex). Only a lone `= n` or `Is Null` (a subform's link on
 * a foreign key: the case to keep fast) on a field of the one table of a plain SELECT (no join, grouping, DISTINCT, TOP, sort, UNION) that keepsRowidOrder: the entries of one value of
 * its own index come in rowid order (the table's), those of a multi-field index (a, b) in b's, and SQLite may skip-scan or cover with that one. Anything else: false, in doubt the plus.
 * (perf/index-probe plugs its probe here: the one place that decides.)
 */
function keepsOrder(b: BoundQuery, name: string, e: Expr): boolean {
  const q = b.query.body, sel = q.k === 'select' ? b.selects.get(q) : undefined;
  if (q.k !== 'select' || !sel || sel.sources.length !== 1 || sel.joins?.length || sel.grouped || q.distinct || q.top || q.groupBy.length || q.orderBy.length) return false;
  const point = (e.k === 'bin' && e.op === '=' && e.l.k === 'subject') || (e.k === 'isnull' && !e.not && e.e.k === 'subject');
  const origin = b.columns.find((c) => sameName(c.name, name))?.origin, src = sel.sources[0];
  if (!point || !origin || src.kind !== 'table' || src.source !== LOCAL_SOURCE || !sameName(origin.table, src.design!.name)) return false;
  const design = src.design!;
  const read = new Set<string>();
  for (const r of b.refs.values()) if (r.kind === 'column' && r.depth === 0) read.add(r.field.toLowerCase());
  for (const c of b.columns) if (c.origin) read.add(c.origin.field.toLowerCase());
  return keepsRowidOrder(design, origin.field, read);
}

/**
 * The compiled query restricted by `filter` and `where` (compileFilter over the output columns, named as the source names them; their
 * stored form is a table's). Same columns as `c`: `"bcx_rowid"` first when it has one, then `"c<k>"`. A field the source
 * lacks: bc:notFound; a criterion compileFilter refuses: bc:invalidArgument (contract 1.2).
 */
function filtered(db: DatabaseSync, b: BoundQuery, c: CompiledSelect, filter: FieldFilter[], where: string | undefined, locale: string): SqlFragment {
  if (!filter.length && where === undefined) return c;
  const shown = (col: BoundQuery['columns'][number]): boolean => !col.hidden;
  if (filter.some((f) => !b.columns.some((col) => shown(col) && sameName(col.name, f.field)))) throw new Error('bc:notFound');
  // a multivalued column holds no value in the rows: its criteria ask the table of values, by the keys the rows carry; the others as a table's
  const multi = filter.filter((f) => b.columns.find((col) => sameName(col.name, f.field))?.multi);
  const plain = filter.filter((f) => !multi.includes(f));
  const design: TableDesign = { name: '', fields: b.columns.filter((col) => shown(col) && !col.multi).map(({ name, props }) => ({ name, props })) };
  let w: SqlFragment;
  try {
    w = compileFilter(design, plain, locale, where, { noIndex: (fd, e) => !keepsOrder(b, fd.name, e) });
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('bc:invalidFilter')) throw new Error(e.message.startsWith('bc:invalidFilter|') ? e.message.replace('invalidFilter', 'invalidArgument') : 'bc:invalidArgument', { cause: e });   // R6: the unknown function's name stays
    throw e;
  }
  const asks = multi.map((f) => {
    const m = b.columns.find((col) => sameName(col.name, f.field))!.multi!;
    return multiFilterOn(db, m.field.values, m.keys.map((i) => `"bcx_f".${quoteIdent(b.columns[i]!.name)}`), f.criteria, locale);   // qualified: the table of values has a column of that name too
  });
  // the rowid's inner name: one no output name takes (a bracketed alias may hold any character; sameName folds more than SQLite)
  let rowid = 'bcx.rowid';
  while (b.columns.some((col) => sameName(col.name, rowid))) rowid += '_';
  const named = [...(c.hasRowid ? [`"bcx_rowid" AS ${quoteIdent(rowid)}`] : []), ...b.columns.map((col, k) => `"c${k}" AS ${quoteIdent(col.name)}`)];
  const back = [...(c.hasRowid ? [`${quoteIdent(rowid)} AS "bcx_rowid"`] : []), ...b.columns.map((col, k) => `${quoteIdent(col.name)} AS "c${k}"`)];
  const conds = [w, ...asks].filter((x) => x.sql !== '' && x.sql !== '1');
  return { sql: `SELECT ${back.join(', ')} FROM (SELECT ${named.join(', ')} FROM (${c.sql})) AS "bcx_f" WHERE ${conds.map((x) => x.sql).join(' AND ') || '1'}`, params: [...c.params, ...conds.flatMap((x) => x.params)] };
}

/** A call of Date(), Now() or Time() (the non-deterministic UDFs): such a count changes without any write. */
const VOLATILE = new RegExp(`\\b(${Object.keys(SQL_FUNCTIONS).filter((n) => !SQL_FUNCTIONS[n].deterministic).join('|')})\\(`);

/** Totals by database, keyed by a hash of (ref, parameter values, filter, where, region) — a `sql` ref holds up to 1 MB — valid for one writeSeq. */
const totals = new WeakMap<DatabaseSync, Map<string, { seq: number; total: number }>>();
const MAX_TOTALS = 256;
/** The count of a page not known yet (-1 is « not asked »). */
const UNKNOWN = -2;

/** Snapshots by database: temp table by hash of (compiled SQL, its params), valid for one writeSeq. */
const snapshots = new WeakMap<DatabaseSync, { seq: number; tables: Map<string, string>; bad: Set<string> /* kept tables found unusable, not rebuilt this sequence */; late: Set<string> /* tables whose DROP failed, tried again (dropTemp) */ }>();
const MAX_SNAPSHOTS = 4;
/**
 * The most rows of a result whose unsorted pages past the first are read by keys when its select list holds a calculated column.
 * ponytail: the key build computes every output column of every row of the result (about 15 µs a row for one calculated column), so a larger
 * result pages the plain way (LIMIT / OFFSET, as before the keys); a sorted page builds its keys whatever the size (it computed the whole result anyway).
 * Lift it by forcing only the base columns the calculated expressions read, not their results, so that the build stays native and cheap.
 * An object so a test can lower it.
 */
export const KEY_LIMITS = {
  keysCalculatedRows: 20_000,
  /**
   * A sorted page reads or builds the keys of its sequence only when it is far: its offset is above `sortedKeysOffset` rows, or it is the `sortedKeysPages`-th
   * distinct offset asked for the same query and sort in the same write sequence. Before that every sorted page is the plain ORDER BY ... LIMIT ? OFFSET ?,
   * as before the keys. ponytail: a build costs about three to four plain sorted pages (200,000 rows), so a user who scrolls a little keeps the times of
   * before the keys and one who goes far pays the build once, then every page reads the keys. Lower them to build sooner (a long scroll gets faster, a short one slower).
   */
  sortedKeysOffset: 2_000,
  sortedKeysPages: 4,
};

/** The distinct offsets of the sorted pages asked, by statement (snapshotKey of the key statement), for one write sequence of one connection: gone with the sequence. */
const sortedPages = new WeakMap<DatabaseSync, { seq: number; asked: Map<string, Set<number>> }>();
const MAX_SORTED_QUERIES = 64;
/** Notes that a sorted page at `offset` is asked for `key` and tells how many distinct offsets were asked (a refresh of a page shown is not a new page). */
function askedSortedPage(db: DatabaseSync, seq: number, key: string, offset: number): number {
  let e = sortedPages.get(db);
  if (e?.seq !== seq) { e = { seq, asked: new Map() }; sortedPages.set(db, e); }
  if (!e.asked.has(key) && e.asked.size >= MAX_SORTED_QUERIES) e.asked.clear(); // ponytail: drop all past 64 queries in one sequence
  const offsets = e.asked.get(key) ?? new Set<number>();
  e.asked.set(key, offsets);
  if (offsets.size < KEY_LIMITS.sortedKeysPages) offsets.add(offset);   // no more is needed to know it is reached
  return offsets.size;
}
let snapshotNo = 0;
/** The rows written to temporary copies (a snapshot, the keys or rows of an export) by connection: row changes of this connection that are not a change of the data (an export's « data changed » stamp takes them out). */
const tempRows = new WeakMap<DatabaseSync, number>();
export const tempWrites = (db: DatabaseSync): number => tempRows.get(db) ?? 0;
export const totalChanges = (db: DatabaseSync): number => (db.prepare('SELECT total_changes() AS n').get() as { n: number }).n;
export const noteTempWrites = (db: DatabaseSync, before: number): void => { tempRows.set(db, tempWrites(db) + totalChanges(db) - before); };

/**
 * The rows of `c`, a UNION that dedups, computed once per write as Access's snapshot: a page, the count, a sort or a filter
 * reads them instead of deduplicating the whole union again. A temp table of `db` (its columns typeless: each value kept as
 * the query gives it), filled by the same SELECT authorizedPrepare accepted, dropped at the next write.
 * ponytail: the 4 latest by database; an LRU by size if several big unions stay open at once.
 */
function snapshot(db: DatabaseSync, c: CompiledSelect, columns: number, seq: number, pass?: () => (() => void) | void): (CompiledSelect & { temp: string }) | undefined {
  const temp = keepTemp(db, c, columns, seq, undefined, undefined, pass);
  return temp === undefined ? undefined : { sql: `SELECT * FROM temp."${temp}"`, params: [], hasRowid: false, temp };
}

/**
 * Drops a kept table, lifting query_only (a link's in-memory copy) for the length of it. Never throws: a DROP that cannot be done (« database table is
 * locked » while another statement of this connection, a recordset's, still reads the table) is put off in `late` and tried again by the next keepTemp
 * (so when the write sequence next moves, and at the next drop); a failed drop must never fail a page. The table keeps its unique name and is in no
 * entry any more, so nothing reads it again meanwhile.
 */
function dropTemp(db: DatabaseSync, s: { late: Set<string> }, t: string): void {
  try {
    const queryOnly = (db.prepare('PRAGMA query_only').get() as { query_only: number }).query_only === 1;
    if (queryOnly) db.exec('PRAGMA query_only=OFF');
    try { db.exec(`DROP TABLE IF EXISTS temp."${t}"`); s.late.delete(t); } finally { if (queryOnly) db.exec('PRAGMA query_only=ON'); }
  } catch { s.late.add(t); }
}

/** Forgets the entry of `key` AND drops its table: an entry forgotten alone leaves its temp table behind until the connection closes. */
function forget(db: DatabaseSync, key: string): void {
  const s = snapshots.get(db), t = s?.tables.get(key);
  if (!s || t === undefined) return;
  s.tables.delete(key);
  dropTemp(db, s, t);
}

const snapshotKey = (c: SqlFragment): string => createHash('sha256').update(JSON.stringify([c.sql, c.params])).digest('base64');

/** The temp table `snapshot` keeps for `c`, built if absent. `ok`: a statement over the new table answering 1 when it may stay;
 *  `pass`: told when a build starts, its result called when it ends. otherwise (or when it cannot be built) it is dropped, remembered as unusable until the next write, and the answer is undefined. */
function keepTemp(db: DatabaseSync, c: SqlFragment, columns: number, seq: number, ok?: (temp: string) => string, forced?: string[], pass?: () => (() => void) | void): string | undefined {
  let s = snapshots.get(db);
  if (s?.seq !== seq) {
    s?.tables.forEach((t) => dropTemp(db, s!, t));
    s = { seq, tables: new Map(), bad: new Set(), late: s?.late ?? new Set() };
    snapshots.set(db, s);
  }
  const drop = (t: string) => dropTemp(db, s!, t);
  for (const t of [...s.late]) drop(t);   // the drops put off: the statement that held the table may be finished
  const key = snapshotKey(c);
  if (s.bad.has(key)) return undefined;
  let temp = s.tables.get(key);
  if (temp === undefined) {
    authorizedPrepare(db, c.sql); // the INSERT below runs this very SELECT
    if (s.tables.size >= MAX_SNAPSHOTS) {
      const [oldest, t] = s.tables.entries().next().value!;
      drop(t);
      s.tables.delete(oldest);
    }
    temp = `bcx_snapshot${++snapshotNo}`;
    // an in-memory copy of a link (text, Excel, Access, ODBC) is query_only, which refuses temp tables too: let it, for the length of this
    const queryOnly = (db.prepare('PRAGMA query_only').get() as { query_only: number }).query_only === 1;
    if (queryOnly) db.exec('PRAGMA query_only=OFF');
    const end = pass?.();
    const before = totalChanges(db);
    try {
      db.exec(`CREATE TEMP TABLE "${temp}" (${Array.from({ length: columns }, (_, k) => `"c${k}"`).join(', ')})`);
      // `forced`: the page statement's output columns, `c` being that statement. The keys are its first column, taken by an outer SELECT that also tests every
      // column (always true, but SQLite cannot know it): a subquery's columns the outer query does not use are left out, which changes the plan (a covering
      // index), so the inner block would walk the rows in another order than the pages do. listScope: an In subquery's list lives as long as this statement.
      if (forced) listScope(() => db.prepare(`INSERT INTO temp."${temp}" SELECT ${forced[0]} FROM (${c.sql}) WHERE ${forced.map((x) => `typeof(${x}) IS NOT NULL`).join(' AND ')}`).run(...c.params));
      else listScope(() => db.prepare(`INSERT INTO temp."${temp}" ${c.sql}`).run(...c.params));
      if (ok && (db.prepare(ok(temp)).get() as { ok: number }).ok !== 1) { drop(temp); s.bad.add(key); return undefined; }
    } catch {
      // Keeping is an optimisation: temp storage full, a query_only that cannot be lifted, a statement failing half-way. Nothing stays (no table, no entry),
      // it is not tried again this sequence, and the caller goes on without it: the plain path answers, and raises its own error if the query is wrong.
      drop(temp);
      s.bad.add(key);
      return undefined;
    } finally {
      noteTempWrites(db, before);
      if (queryOnly) db.exec('PRAGMA query_only=ON');
      if (typeof end === 'function') end();
    }
  }
  s.tables.delete(key);
  s.tables.set(key, temp); // the latest used last
  return temp;
}

/** What an export (pageQuerySource, `hold`) keeps of a query between two pages, with no statement open: `read` gives the page after the one read last (undefined: this export
 *  reads the next pages by offset, as the datasheet does); `close` drops what it holds (a stopped or failed export, the last page). `read` stays empty when the query is not read that way. */
export interface RowCursor { read?: (limit: number) => SourcePage | undefined; close: () => void }

/** The most a copy of the rows of a result may weigh (an estimate from its first page): above it the export reads by offset, as the datasheet does, rather than write more than this to the temporary folder. */
export const EXPORT_COPY = { limit: 256 * 1024 * 1024, /** the records whose sort keys one statement reads (chunked: a statement holds the file's read lock while it runs) */ chunk: 20000 };
const cellBytes = (v: SqlValue): number => (v === null ? 1 : typeof v === 'string' ? v.length : typeof v === 'number' || typeof v === 'bigint' ? 8 : (v as Uint8Array).byteLength);
/** A copy that cannot be made for lack of room (by SQLite's result code: FULL, IOERR, CANTOPEN, NOMEM, TOOBIG); everything else, busy included, is rethrown. */
export const noRoom = (e: unknown): boolean => [13, 10, 14, 7, 18].includes((e as { errcode?: number } | null)?.errcode === undefined ? -1 : (e as { errcode: number }).errcode % 256);

/**
 * A page of a query or SQL source: the compiled query as a derived table, filtered by `req.filter` and `req.where` (see `filtered`), sorted
 * by `req.sort` (unknown field: bc:notFound), ties kept in the query's own order (its row position); `rowids` of the key
 * table when the query is updatable. `total` counts the filtered rows, cached until the next write (never for a query or
 * filter calling Date(), Now() or Time()).
 */
export function pageQuerySource(x: QueryDb, ref: QueryRef, req: SourcePageRequest, ctx: QueryCtx, resolved = resolve(x, ref), hold?: RowCursor): SourcePage {
  const db = queryConn(x).dbOf(resolved.source, false);
  const values = paramValues(resolved, req.params ?? {}, ctx.info);
  const b = expandCrosstab(x, resolved, values, ctx.info); // a crosstab: its headings from these values (R11)
  const columns = b.crosstab && { columns: b.columns.map((x) => x.name) }; // R14
  // a crosstab's heading gone (its last row deleted): its sort and criteria go, the page brings the columns to rebuild (R14)
  const shown = (field: string) => !b.crosstab || b.columns.some((c) => sameName(c.name, field));
  const sort = (req.sort ?? []).filter((s) => shown(s.field)), filter = (req.filter ?? []).filter((f) => shown(f.field));
  const keys = sort.map((s) => {
    const k = b.columns.findIndex((c) => !c.hidden && sameName(c.name, s.field));
    if (k < 0 || b.columns[k].multi) throw new Error('bc:notFound');   // a multivalued column is not sorted (the engine offers no order on it)
    return orderKeys(`"c${k}"`, b.columns[k].type, s.dir);
  });
  const seq = ctx.writeSeq();
  // Kept for the tables of this file, and for a linked BaseCraft or SQLite file with its own connection (its changes move the sequence: another connection's commit by its data_version,
  // this session's own writes by writeDb and its total_changes). NOT for the in-memory copies of Access, text, Excel or ODBC rows, a server's rows, nor a query over several sources:
  // they change with no write here, or are read for this run.
  const linked = resolved.source !== LOCAL_SOURCE && queryConn(x).linkedFile?.(resolved.source) === true;
  const keepable = resolved.source === LOCAL_SOURCE || linked;
  // the wide text look (compile.ts) only for a first page: the count and the pages past it keep the form whose keys they read once kept (the page kind, never a cache, picks the form)
  let compiled: CompiledSelect & { temp?: string } = compile(b, values, ctx.info, keepable ? db : undefined, false, false, false, req.offset === 0 && req.limit > 0);
  const body = b.query.body;
  // a union that dedups, a totals query (with or without GROUP BY: `b.aggregate` also holds for an aggregate or a HAVING alone), a DISTINCT, a DISTINCTROW that is not updatable, a crosstab (never updatable: no rowid to keep): computed once per write, tables of this file and of a linked BaseCraft / SQLite file (`keepable`)
  const grouped = body.k === 'select' && !compiled.hasRowid && (body.groupBy.length > 0 || b.aggregate || body.distinct || body.distinctRow === true || b.crosstab !== undefined) && keepable;
  if (((body.k === 'union' && body.all.includes(false)) || grouped) && !VOLATILE.test(compiled.sql)) compiled = snapshot(db, compiled, b.columns.length, seq, () => ctx.onPass?.('snapshot')) ?? compiled;   // not kept (see keepTemp): the query itself answers
  let c = { ...filtered(db, b, compiled, filter, req.where, ctx.info.locale), hasRowid: compiled.hasRowid };
  if (req.rowids) {   // only these rows of the key table (a Data Entry form reads again its own records)
    if (!c.hasRowid) throw new Error('bc:invalidArgument');
    c = { ...c, sql: `SELECT * FROM (${c.sql}) WHERE "bcx_rowid" IN (${req.rowids.map(() => '?').join(', ')})`, params: [...c.params, ...req.rowids] };   // MAX_AMONG keeps the list within SQLite's bound variables
    // a join that fans out (several rows per key record) cannot be read by key: the caller scans. An Add-mode datasheet shows every row of its records, fanned out or not.
    if (!req.among && Number(run(db, `SELECT count(*) FROM (${c.sql})`, c.params, compiled.temp)[0][0]) > new Set(req.rowids).size) throw new Error('bc:invalidArgument');
  }

  const cache = totals.get(db) ?? new Map<string, { seq: number; total: number }>();
  totals.set(db, cache);
  const key = createHash('sha256').update(JSON.stringify([ref, values, filter, req.where ?? null, ctx.info.locale, req.rowids ?? null])).digest('base64');
  const volatile = VOLATILE.test(c.sql) || b.materialized !== undefined;   // a server's rows read for this run: no write here moves, nothing to cache by
  let total = !volatile && cache.get(key)?.seq === seq ? cache.get(key)!.total : req.count === false ? -1 : UNKNOWN;
  const remember = (n: number): number => {
    if (cache.size >= MAX_TOTALS) cache.clear(); // ponytail: drop all past 256 keys; an LRU if forms page many parameter sets
    if (!volatile) cache.set(key, { seq, total: n });
    return n;
  };
  // The keys of an updatable query's rows (its `bcx_rowid`, in the page's order) are kept once per write, as Access keeps the keys of the rows it found:
  // the count and the pages past the first or sorted read them instead of running the query's conditions again from row 0. Built only when a full pass
  // is about to happen anyway (the count, an offset, a sort), never for a first page. Not for a volatile query (it changes without a write), nor a
  // source that is not `keepable`. Unusable keys (a row without key record, a key twice: an outer or fan-out join) or a temp table gone (a rolled back
  // transaction) leave the plain LIMIT / OFFSET path, which answers the same rows.
  const out = [...(c.hasRowid ? ['"bcx_rowid"'] : []), ...b.columns.map((_, k) => `"c${k}"`)].join(', ');
  // the query's own ORDER BY stays inside; row_number() over its rows, in that order, breaks the page sort's ties
  const from = keys.length ? `(SELECT *, row_number() OVER () AS "bcx_pos" FROM (${c.sql}))` : `(${c.sql})`;
  const order = keys.length ? ` ORDER BY ${keys.join(', ')}, "bcx_pos"` : '';
  // RULE: every page of one sequence comes from one order, the order of this very statement. Without an ORDER BY that order is the plan's, and two
  // statements over the same query need not get the same plan (one asking for the row id alone may walk a covering index), so the keys are
  // not a statement of their own: the page statement is run with no limit (LIMIT -1) as the inner block of the INSERT that keeps its row ids (keepTemp, `forced`).
  const pageSql = `SELECT ${out} FROM ${from} AS "bcx_q"${order} LIMIT ? OFFSET ?`;
  const keysSel = { sql: pageSql, params: [...c.params, -1, 0] };
  // Only when a pass is expensive: a sort, or a condition run through JavaScript (bc_cmp, bc_truth or bc_fxt (a fused tree) wrap every compiled condition; a native one
  // such as `[N°] = 5`, or none, emits neither and SQLite pages it fast). bc_gkey (a text join on keys, index served) and bc_out (a calculated
  // column, only the page's rows) do not count.
  // An export reads the query once: its first page opens the statement, the pages after it come from it (no key kept, no offset). Queries over the tables of this file only.
  const stream = hold !== undefined && req.offset === 0 && req.limit > 0 && !req.rowids && !volatile && resolved.source === LOCAL_SOURCE
    && !/bc_(cmp|truth|fxn?t)\(/.test(c.sql);   // a filter judged in JavaScript: main's keys are kept (measured: the stream was 1.5 to 2 times slower on 200,000 rows)
  let keyed = !stream && c.hasRowid && !req.rowids && !volatile && keepable && (keys.length > 0 || /bc_(cmp|truth|fxn?t)\(/.test(c.sql));
  let table: string | undefined, built = false;
  // A calculated output column (bc_out, bc_outs, or a fused tree's bc_fxo / bc_fxno: compile.ts, outSql) is computed for every row by the key
  // statement, which forces every output column (the rule above), where the plain count (select list dropped) computes none: ten times slower to open a
  // query. So the count does not build the keys of such a query: it runs plain, and the keys come when a page needs them (an offset, a sort).
  // ponytail: a regex on the compiled SQL (over-reads a nested query's own calculated column: then the count is the plain one, as before the branch).
  const calculated = /bc_(out[st]?|fxn?o)\(/.test(c.sql);
  // The keys of this very statement already kept for this sequence (by an earlier page or count): read, never built by the ask that finds them there.
  const kept = (): boolean => { const k = snapshots.get(db); return k?.seq === seq && k.tables.has(snapshotKey(keysSel)); };
  // A sort is a full pass too, and so is the count of a sorted query where the count itself needs no sort: the count runs plain (the query without its select
  // list nor its order), or reads the keys if they are there.
  const prefiltered = (): boolean => { try { return countStatement().sql.includes(' IN (SELECT rowid FROM '); } catch { return false; } };
  const viaKeys = <T>(f: (t: string) => T, forCount = false): T | undefined => {
    if (!keyed) return undefined;
    // a count the compiler reads through the text pre-filter (a criterion on an indexed text: compile.ts COUNT_PROBE) costs a fraction of the pass the keys take: it runs plain
    if (forCount && (calculated || keys.length > 0 || prefiltered()) && !built && !kept()) return undefined;
    if (!built) { built = true; table = keepTemp(db, keysSel, 1, seq, (t) => `SELECT (count(*) = count("c0") AND count(*) = count(DISTINCT "c0")) AS ok FROM temp."${t}"`, [...(c.hasRowid ? ['"bcx_rowid"'] : []), ...b.columns.map((_, k) => `"c${k}"`)], () => ctx.onPass?.('keys')); }
    if (table === undefined) { keyed = false; return undefined; }
    try { return f(table); } catch { forget(db, snapshotKey(keysSel)); keyed = false; return undefined; }   // gone with a rollback, or a read that fails (the plain path then raises its own error)
  };
  // The count over the query itself does not depend on the order of its rows: it is the statement compiled without the covering guard (compile.ts, uncoveredColumn), which lets
  // SQLite count on the narrowest index. Compiled here, when the count really runs (not for a cached total, not for the kept keys); every other read of the query keeps the guard.
  // Not for a kept snapshot (nothing to guard), the rows of a key table (`req.rowids`) nor a statement the option leaves as it is.
  let counting: SqlFragment | undefined;   // compiled once (the probes it runs cost milliseconds)
  const countStatement = (): SqlFragment => counting ??= countStatement0();
  const countStatement0 = (): SqlFragment => {
    if (compiled.temp !== undefined || req.rowids) return c;
    // The ORDER BY of the query is left out as well (it changes no count unless TOP): SQLite sorted the whole result before counting it (1,000,000 records of 100 columns, a sort on a text: 5 s, a colleague's save refused as busy).
    const sq = body.k === 'select' && !body.top && body.orderBy.length > 0 ? body : undefined, kept = sq?.orderBy;
    if (sq) sq.orderBy = [];
    let free: CompiledSelect & { temp?: string };
    try { free = compile(b, values, ctx.info, keepable ? db : undefined, true); }   // the same probe as the page's statement
    finally { if (sq) sq.orderBy = kept!; }
    return free.sql === compiled.sql ? c : filtered(db, b, free, filter, req.where, ctx.info.locale);
  };
  const counted = (): number => {   // the count over the query itself: a full pass
    const end = ctx.onPass?.('count');
    try { const f = countStatement(); return Number(run(db, `SELECT count(*) FROM (${f.sql})`, f.params, compiled.temp)[0][0]); } finally { if (typeof end === 'function') end(); }
  };
  const countRows = (): number => remember(viaKeys((t) => Number(run(db, `SELECT count(*) FROM temp."${t}"`, [], t)[0][0]), true) ?? counted());
  const lazy = total === UNKNOWN && req.limit > 0;   // a page shorter than its limit tells the count itself: no second pass over the query
  if (total === UNKNOWN && !lazy) total = countRows();
  let aggregates: SourcePage['aggregates'];
  if (req.aggregates) {
    const specs = req.aggregates.map((a) => {
      const k = b.columns.findIndex((col) => !col.hidden && sameName(col.name, a.field));
      if (k < 0 || b.columns[k].multi) throw new Error('bc:notFound');
      return { col: `"c${k}"`, fn: a.fn, numeric: b.columns[k].props.type !== 'dateTime' };
    });
    // the authorizer allows no sum, avg, min or max: it checks the query's own SELECT, which the totals' fixed wrapper then runs
    authorizedPrepare(db, c.sql, compiled.temp);
    try {
      aggregates = listScope(() => aggregateRun(db, specs, `(${c.sql})`, c.params));
    } catch (e) {
      throw queryError(e);
    }
  }
  if (req.limit === 0) return { rows: [], rowids: [], total, ...columns, ...(aggregates ? { aggregates } : {}) };

  const small = keys.length > 0 || !calculated || (total >= 0 && total <= KEY_LIMITS.keysCalculatedRows);   // a calculated column: the build computes it for every row
  // A sorted page is the plain statement, as before the keys, while the user scrolls a little: SQLite answers ORDER BY ... LIMIT with a bounded sort, where the keys
  // are a full sort of every row with every output column kept (KEY_LIMITS.sortedKeysOffset, sortedKeysPages). Once the keys exist every sorted page reads them.
  // Both come from one order, the same statement text: bcx_pos makes the sort total, with no tie for the bounded and the full sort to break apart.
  const sortedKeys = keys.length > 0 && keyed && (built || kept() || req.offset > KEY_LIMITS.sortedKeysOffset || askedSortedPage(db, seq, snapshotKey(keysSel), req.offset) >= KEY_LIMITS.sortedKeysPages);
  // An export (hold): the pages after the first are read with no statement open between two of them, so a colleague's save never waits for the export.
  //  A. one table with a key, no sort of its own, no TOP / DISTINCT / totals (a filter and calculated columns allowed): each page is the rows after the last key of the page before it, in the order the
  //     pages have (the table's, for the page statement keeps the covering guard and every criterion but a lone one carries a unary plus): the table export's rule, no copy.
  //  B. any other shape of this base's tables (its own sort, a join, totals, a union, a crosstab…), when the result is more than a page and a copy is not too big: the result is
  //     copied once into temporary storage (not the base file), on the page after the first (a Stop at the first page pays nothing): the keys of its rows when it has them and no calculated
  //     column, else its rows. A row deleted meanwhile is skipped, one changed is read as it is then, one added is not exported; the multivalued and attachment columns are filled at read time
  //     (as every page of the datasheet). The copy is dropped by `close`, whatever ends the export.
  //  Anything else, and a copy that cannot be made for lack of room, is read by offset (undefined).
  const arm = (first: SqlValue[][]): void => {
    const sq = body.k === 'select' ? body : undefined, sel = sq && b.selects.get(sq);
    const oneTable = c.hasRowid && sq !== undefined && sel !== undefined && sel !== null && sel.sources.length === 1 && sel.sources[0]!.kind === 'table' && sel.sources[0]!.source === LOCAL_SOURCE && !sel.joins?.length && !sel.grouped && !sq.distinct && sq.distinctRow !== true && !sq.top && sq.groupBy.length === 0 && compiled.temp === undefined;
    const lastKey = first[first.length - 1]?.[0];
    if (oneTable && keys.length === 0 && sq!.orderBy.length === 0 && typeof lastKey === 'number') {
      let last = lastKey;
      hold!.read = (limit) => {
        const rs = run(db, `SELECT ${out} FROM (${c.sql}) AS "bcx_q" WHERE "bcx_rowid" > ? ORDER BY "bcx_rowid" LIMIT ?`, [...c.params, last, limit]);
        if (rs.length) last = rs[rs.length - 1]![0] as number;
        if (rs.length < limit) hold!.read = undefined;
        return shape(rs, -1, false);
      };
      hold!.close = () => { hold!.read = undefined; };
      return;
    }
    const byKeys = oneTable && !calculated;
    if (!byKeys) {   // a copy of the rows: its size is guessed from the first page
      const width = first.reduce((n, r) => n + r.reduce((m: number, v) => m + cellBytes(v), 0), 0) / first.length;
      if (width * total > EXPORT_COPY.limit) return;
    }
    const made: string[] = [];
    const queryOnly = (db.prepare('PRAGMA query_only').get() as { query_only: number }).query_only === 1;
    const lift = <T>(f: () => T): T => { if (queryOnly) db.exec('PRAGMA query_only=OFF'); try { return f(); } finally { if (queryOnly) db.exec('PRAGMA query_only=ON'); } };
    const drop = (): void => {
      for (const t of made.splice(0)) { try { lift(() => db.exec(`DROP TABLE IF EXISTS temp."${t}"`)); } catch { /* the connection's close drops it */ } }
    };
    const close = (): void => { hold!.read = undefined; drop(); };
    let table: string | undefined, keyed2 = false, end = 0, at = req.limit;   // `at`: the rowid of the last record of the copy read (the first page was read plain)
    const build = (): void => {
      probeNow(db);
      authorizedPrepare(db, pageSql, compiled.temp);   // the statements below run this very SELECT
      const params = [...c.params, -1, 0] as SqlValue[];
      const temp = (cols: string[]): string => { const t = `bcx_export${++snapshotNo}`; made.push(t); lift(() => db.exec(`CREATE TEMP TABLE "${t}" (${cols.map((x) => `"${x}"`).join(', ')})`)); return t; };
      const before = totalChanges(db);
      try {
        if (byKeys) {   // the keys only: the first column of the statement, the others tested so that SQLite walks the rows in the order the pages did (keepTemp)
          const t = temp(['kk']);
          const all = out.split(', ');
          // The key and the sort's columns alone (a row's other columns in the sorter made this one statement 35 times longer: 66 s at 1,000,000 rows of 100 columns, a colleague's save refused as busy
          // after 5 s), in the order of pageSql, whose ties it breaks as pageSql does (bcx_pos). A tie the first page (plain statement) and this one break differently is dealt with below.
          // The rows are numbered by the very block pageSql numbers them with (`from`: its SELECT * keeps its plan, a narrower one could walk a covering index, and break the ties of the order in another order).
          // Without a sort of its own the query's ORDER BY (inside c.sql) is flattened into this statement, whose sorter then keeps the key alone: every column is still read (the typeof guard), so SQLite plans as it did for pageSql.
          const narrow = keys.length ? `SELECT "bcx_rowid" FROM ${from} AS "bcx_q"${order}` : `SELECT "bcx_rowid" FROM (${c.sql}) AS "bcx_q" WHERE ${out.split(', ').map((x) => `typeof(${x}) IS NOT NULL`).join(' AND ')}`;
          lift(() => listScope(() => db.prepare(`INSERT INTO temp."${t}" ${narrow}`).run(...c.params)));
          // a key twice or Null cannot be read by key: the rows themselves are copied
          if ((db.prepare(`SELECT (count(*) = count("kk") AND count(*) = count(DISTINCT "kk")) AS ok FROM temp."${t}"`).get() as { ok: number }).ok === 1) {
            table = t; keyed2 = true; at = 0;
            // the first page was read by its own statement: its records leave the copy, so each is written once whatever a tie broke differently
            const done = first.map((r) => r[0]);
            for (let i = 0; i < done.length; i += 500) { const part = done.slice(i, i + 500); lift(() => db.prepare(`DELETE FROM temp."${t}" WHERE "kk" IN (${part.map(() => '?').join(', ')})`).run(...part)); }
          }
          else { lift(() => db.exec(`DROP TABLE temp."${t}"`)); made.length = 0; }
        }
        if (table === undefined) {
          const t = temp(out.split(', ').map((_, k) => `k${k}`));
          lift(() => listScope(() => db.prepare(`INSERT INTO temp."${t}" ${pageSql}`).run(...params)));
          table = t;
        }
        end = (db.prepare(`SELECT max(rowid) AS m FROM temp."${table}"`).get() as { m: number | null }).m ?? 0;
      } finally { noteTempWrites(db, before); }
    };
    hold!.close = close;
    hold!.read = (limit) => {
      if (table === undefined) {
        try { build(); } catch (e) { close(); if (noRoom(e)) return undefined; throw e; }
      }
      const t = table!;
      const got: SqlValue[][] = [];
      try {
        while (got.length < limit) {
          if (at >= end) { close(); break; }
          const upTo = Math.min(end, at + limit - got.length);
          // the key table drives, the query's rows are found by key; a row deleted meanwhile is absent, and the window moves on until the page is full or the keys end
          const rs = keyed2
            ? run(db, `SELECT ${out} FROM temp."${t}" AS "bcx_k" CROSS JOIN (${c.sql}) AS "bcx_q" ON "bcx_q"."bcx_rowid" = "bcx_k"."kk" WHERE "bcx_k".rowid > ? AND "bcx_k".rowid <= ? ORDER BY "bcx_k".rowid`, [...c.params, at, upTo], t)
            : run(db, `SELECT * FROM temp."${t}" WHERE rowid > ? AND rowid <= ? ORDER BY rowid`, [at, upTo], t);
          at = upTo;
          got.push(...rs);
        }
      } catch (e) { close(); throw e; }
      return shape(got, -1, false);
    };
  };
  /**
   * The last pages of a long result, read from its end: a page past the middle of a result whose count is known is the first page of the same order reversed, which SQLite answers with a bounded
   * sort of `limit` rows (what a first page costs) where OFFSET holds every row before it (a sort of the whole table: minutes at 500,000 rows of 100 columns). Same rows, same order:
   * - a datasheet sort: the same statement with every key direction flipped and the row position `bcx_pos` (which makes the order total, no tie) descending;
   * - the query's own ORDER BY, or none: the query compiled in the reverse order (compile.ts `reverse`: only where that is the exact mirror), no filter on it.
   * The rows are then turned back. A count that does not match (the data moved without a write here) leaves the plain statement.
   */
  let rows: SqlValue[][] | undefined;
  if (!stream && !built && !kept() && total >= 0 && req.limit > 0 && req.offset > KEY_LIMITS.sortedKeysOffset && total - req.offset - req.limit < req.offset && !req.rowids) {
    const end = Math.min(req.offset + req.limit, total), count = end - req.offset;
    let back: SqlValue[][] | undefined;
    if (count > 0 && keys.length > 0) {
      const flipped = sort.map((x) => { const k = b.columns.findIndex((col) => !col.hidden && sameName(col.name, x.field)); return orderKeys(`"c${k}"`, b.columns[k].type, x.dir === 'asc' ? 'desc' : 'asc'); });
      back = run(db, `SELECT ${out} FROM ${from} AS "bcx_q" ORDER BY ${flipped.join(', ')}, "bcx_pos" DESC LIMIT ? OFFSET ?`, [...c.params, count, total - end], compiled.temp);
    } else if (count > 0 && compiled.temp === undefined && filter.length === 0 && req.where === undefined && c.hasRowid) {
      const r = compile(b, values, ctx.info, keepable ? db : undefined, false, false, true);
      if (r.reversed) back = run(db, `SELECT ${out} FROM (${r.sql}) AS "bcx_q" LIMIT ? OFFSET ?`, [...r.params, count, total - end]);
    }
    if (back?.length === count) rows = back.reverse();
  }
  const early = rows !== undefined;
  rows ??= (!stream && ((keys.length === 0 && req.offset > 0 && small) || sortedKeys)) && !early ? viaKeys((t) => {
    const ids = run(db, `SELECT "c0" FROM temp."${t}" WHERE rowid > ? AND rowid <= ? ORDER BY rowid`, [req.offset, req.offset + req.limit], t).map((r) => r[0]);
    if (!ids.length) return [];
    const got = new Map(run(db, `SELECT ${out} FROM (${c.sql}) AS "bcx_q" WHERE "bcx_rowid" IN (${ids.map(() => '?').join(', ')})`, [...c.params, ...ids]).map((r) => [r[0], r]));
    return ids.map((id) => got.get(id)).filter((r) => r !== undefined);   // a row changed meanwhile by another process is absent
  }) : undefined;
  const byKeys = rows !== undefined;
  // the rows of a page as the datasheet gets them: the multivalued columns and the Attachment counts filled, the key column split off
  const shape = (rs: SqlValue[][], count: number, first: boolean): SourcePage => {
    if (b.columns.some((col) => col.multi)) {   // the values of the multivalued columns, by the keys the rows carry; the hidden key columns go unless the datasheet asks for them
      fillMulti(db, b, rs, c.hasRowid ? 1 : 0, req.multiKeys === true || req.multiJson === true);
      if (!req.multiKeys) { const keep = (c.hasRowid ? 1 : 0) + b.columns.filter((col) => !col.hidden).length; rs = rs.map((r) => r.slice(0, keep)); }
    }
    // an Attachment column holds a set id: the page shows the number of files (as the table's datasheet), Null without any
    const att = b.columns.flatMap((col, k) => (col.type === 'attachment' ? [k] : []));
    if (att.length) {
      const n = db.prepare('SELECT count(*) AS n FROM bc_attachments WHERE set_id = ?');
      const at = c.hasRowid ? 1 : 0;
      for (const r of rs) for (const k of att) { const v = r[at + k]; if (v !== null) r[at + k] = Number(n.get(v as number)!.n); }
    }
    const agg = first && aggregates ? { aggregates } : {};
    return c.hasRowid
      ? { rows: rs.map((r) => r.slice(1)), rowids: rs.map((r) => (r[0] === null ? null : typeof r[0] === 'string' ? r[0] : Number(r[0]))) /* an outer join's row without its key record: "~<table>:<rowid>" of the first record it has (keyless) */, total: count, ...agg }
      : { rows: rs, rowids: rs.map(() => null), total: count, ...(first ? columns : {}), ...agg };
  };
  /**
   * An export (hold) of a sorted query over one table of this file, read by chunks: the sort is the one full pass of a big result (a key function called for every row, 1,000,000 records of 100 columns: 10 s),
   * and a statement that long holds the file's read lock, so a colleague's save waited past busy_timeout and failed. Here the keys of CHUNK records are read per statement, in key order (rowid), into a
   * temporary table, the lock released between two statements, then sorted in temporary storage (no lock on the file). The order is exactly pageSql's when SQLite walks the table in rowid order
   * (a plan that is a plain scan, checked below): the datasheet's keys, then the query's own ORDER BY (plain columns that it also shows), then the order the rows come in (rowid). Anything else
   * (a join, TOP, DISTINCT, totals, a calculated key, an index or search in the plan, a result of one chunk) returns undefined and is read as before.
   */
  const chunked = (): SqlValue[][] | undefined => {
    const sq = body.k === 'select' ? body : undefined, sel = sq && b.selects.get(sq);
    if (!sq || !sel || !c.hasRowid || sel.sources.length !== 1 || sel.sources[0]!.kind !== 'table' || sel.sources[0]!.source !== LOCAL_SOURCE || sel.joins?.length || sel.grouped || sq.distinct || sq.distinctRow === true
      || sq.top || sq.groupBy.length > 0 || compiled.temp !== undefined || b.columns.length !== sel.columns.length || b.columns.some((col) => col.multi)) return undefined;
    if (!keys.length && !sq.orderBy.length) return undefined;
    // the key columns: the datasheet's, then the query's own (a plain column that it shows too, of a type whose keys orderKeys writes as the query does)
    const ordered: { k: number; dir: 'asc' | 'desc' }[] = sort.map((x) => ({ k: b.columns.findIndex((col) => !col.hidden && sameName(col.name, x.field)), dir: x.dir }));
    for (const o of sq.orderBy) {
      const r = o.e.k === 'id' ? b.refs.get(o.e) : undefined;
      if (r?.kind !== 'column' || r.depth !== 0 || r.multi || !['shortText', 'longText', 'number', 'currency', 'dateTime', 'yesNo', 'autoNumber'].includes(r.type)) return undefined;
      const k = sel.columns.findIndex((col) => { const q = b.refs.get(col.expr); return q?.kind === 'column' && q.src === r.src && q.field === r.field; });
      if (k < 0 || b.columns[k]!.hidden || b.columns[k]!.type !== r.type) return undefined;
      ordered.push({ k, dir: o.dir });
    }
    // the same query without its own ORDER BY: the rows in scan order, read by a rowid range
    const own = sq.orderBy;
    let free: CompiledSelect & { temp?: string };
    try { sq.orderBy = []; free = compile(b, values, ctx.info, keepable ? db : undefined); } finally { sq.orderBy = own; }
    if (free.temp !== undefined || !free.hasRowid) return undefined;
    const c0 = filtered(db, b, free, filter, req.where, ctx.info.locale);
    const scan = (sql: string, ps: SqlValue[]): boolean => (db.prepare(`EXPLAIN QUERY PLAN SELECT ${out} FROM (${sql}) AS "bcx_q"`).all(...ps) as { detail: string }[])
      .every((r) => /^SCAN \S+$/.test(r.detail) || /^USE TEMP B-TREE FOR (LAST TERM OF )?ORDER BY$/.test(r.detail));
    if (!scan(c.sql, c.params as SqlValue[]) || !scan(c0.sql, c0.params as SqlValue[])) return undefined;
    const parts = ordered.map((x) => ({ ...orderKeyParts(`"c${x.k}"`, b.columns[x.k]!.type), dir: keyDirection(x.dir) }));
    const stmtKeys = parts.flatMap((x) => [x.sk, x.gk]);
    const CHUNK = EXPORT_COPY.chunk;
    const made: string[] = [];
    const queryOnly = (db.prepare('PRAGMA query_only').get() as { query_only: number }).query_only === 1;
    const lift = <T>(f: () => T): T => { if (queryOnly) db.exec('PRAGMA query_only=OFF'); try { return f(); } finally { if (queryOnly) db.exec('PRAGMA query_only=ON'); } };
    const close = (): void => {
      hold!.read = undefined;
      for (const t of made.splice(0)) { try { lift(() => db.exec(`DROP TABLE IF EXISTS temp."${t}"`)); } catch { /* the connection's close drops it */ } }
    };
    const before = totalChanges(db);
    hold!.close = close;
    try {
      probeNow(db);
      authorizedPrepare(db, `SELECT "bcx_rowid", ${stmtKeys.join(', ')} FROM (${c0.sql}) AS "bcx_q" WHERE "bcx_rowid" > ? ORDER BY "bcx_rowid" LIMIT ?`, undefined);
      const mk = (cols: string[]): string => { const t = `bcx_export${++snapshotNo}`; made.push(t); lift(() => db.exec(`CREATE TEMP TABLE "${t}" (${cols.map((x) => `"${x}"`).join(', ')})`)); return t; };
      const kt = mk(['rid', ...stmtKeys.map((_, i) => `k${i}`)]);
      const chunk = db.prepare(`INSERT INTO temp."${kt}" SELECT "bcx_rowid", ${stmtKeys.join(', ')} FROM (${c0.sql}) AS "bcx_q" WHERE "bcx_rowid" > ? ORDER BY "bcx_rowid" LIMIT ?`);
      const lastOf = db.prepare(`SELECT "rid" AS r FROM temp."${kt}" WHERE rowid = (SELECT max(rowid) FROM temp."${kt}")`);
      let last = -Infinity, n = 0;
      for (;;) {
        const got = Number(lift(() => listScope(() => chunk.run(...c0.params, last, CHUNK))).changes);
        n += got;
        if (got < CHUNK) break;
        last = (lastOf.get() as { r: number }).r;
        if (typeof last !== 'number') { close(); return undefined; }
      }
      if (n <= CHUNK) { close(); return undefined; }   // one chunk: a result that small is read as before
      const t = mk(['kk']);
      const order = parts.map((x, i) => `"k${2 * i}" ${x.dir}, "k${2 * i + 1}" ${x.dir.split(' ')[0]}`).join(', ');
      lift(() => db.exec(`INSERT INTO temp."${t}" SELECT "rid" FROM temp."${kt}" ORDER BY ${order}, rowid`));
      lift(() => db.exec(`DROP TABLE temp."${kt}"`)); made.splice(made.indexOf(kt), 1);
      const end = n;
      let at = 0;
      const fetch = (limit: number): SqlValue[][] => {
        const got: SqlValue[][] = [];
        try {
          while (got.length < limit) {
            if (at >= end) { close(); break; }
            const upTo = Math.min(end, at + limit - got.length);
            got.push(...run(db, `SELECT ${out} FROM temp."${t}" AS "bcx_k" CROSS JOIN (${c.sql}) AS "bcx_q" ON "bcx_q"."bcx_rowid" = "bcx_k"."kk" WHERE "bcx_k".rowid > ? AND "bcx_k".rowid <= ? ORDER BY "bcx_k".rowid`, [...c.params, at, upTo], t));
            at = upTo;
          }
        } catch (e) { close(); throw e; }
        return got;
      };
      hold!.read = (limit) => shape(fetch(limit), -1, false);
      return fetch(req.limit);
    } catch (e) { close(); if (noRoom(e)) return undefined; throw e; } finally { noteTempWrites(db, before); }
  };
  let viaChunks = false;
  if (rows === undefined && stream && hold !== undefined) { const r = chunked(); if (r) { rows = r; viaChunks = true; } }
  rows ??= run(db, pageSql, [...c.params, req.limit, req.offset], compiled.temp);
  if (lazy) total = !byKeys && rows.length < req.limit && (rows.length > 0 || req.offset === 0) ? remember(req.offset + rows.length) : countRows();
  if (stream && !viaChunks && rows.length === req.limit && total > req.limit) arm(rows);
  return shape(rows, total, true);
}

/**
 * Save check of a query definition (objects.save): its shape and SQL (parseQueryDefinition), then its binding against the
 * catalog where `name` already holds the new SQL, so a cycle through it is found (`QA → QB → QA`). Action queries are
 * checked too; a pass-through only has its connector and params checked (C6 R13). Throws bc:invalidQuery|… or bc:queryBind|…; the caller writes nothing then.
 */
export function checkQueryDefinition(x: QueryDb, name: string, definition: unknown, connectors: ConnectorRegistry = CONNECTORS): void {
  const { sql } = parseQueryDefinition(definition);
  const pt = passThroughOf(definition);
  if (pt) { // C6 R13: its connector reads the params; nothing is bound (the text is the server's)
    if (pt.kind === 'odbc') return; // its params were checked by passThroughOf
    const connector = connectors[pt.kind];
    if (!connector?.capabilities.passThrough) throw new Error(`bc:serverNotSupported|passThrough|${pt.kind}`);
    connector.params(pt.params);
    return;
  }
  const base = queryConn(x).catalog;
  bindQuery(parseSql(sql), { ...base, query: (n) => (sameName(n, name) ? sql : base.query(n)) }, name);
}

/**
 * A lookup's Row Source (A2-R18) or a Record Source text as a ref (contract 1.2): SQL when it starts with SELECT, TRANSFORM
 * or PARAMETERS; else a table, then a saved query (sameName, stored spelling); null when neither exists.
 */
export function rowSourceRef(db: DatabaseSync, text: string): RecordSourceRef | null {
  if (isSqlSource(text)) return { kind: 'sql', sql: text };
  const name = text.trim();
  const table = listTables(db).find((t) => sameName(t.name, name));
  if (table) return { kind: 'table', name: table.name };
  const link = findLink(db, name);   // a linked table: read through the session's catalog
  if (link) return { kind: 'table', name: link.name };
  const query = getObject(db, 'query', name);
  return query && { kind: 'query', name: query.name };
}

/** A lookup's Row Source, never a crosstab (R12): bc:queryBind|crosstabAsSource|<its name>. */
function lookupSource(db: QueryDb, ref: QueryRef): BoundQuery {
  const b = resolve(db, ref);
  if (b.crosstab) throw new QueryBindError('crosstabAsSource', ref.kind === 'query' ? ref.name : '');
  return b;
}

/** Limit To List through a query or SQL Row Source: column `column` of the source holds `value`, compared as stored; run where
 *  its tables are (C7 R12: a server link's Row Source over local tables or file links). */
export function sourceHasValue(x0: QueryDb, ref: QueryRef, column: number, value: SqlValue, info: LocaleInfo): boolean {
  const x = 'front' in x0 ? x0 : scopeOf(x0);
  const b = lookupSource(x, ref);
  if (!Number.isSafeInteger(column) || column < 0 || column >= b.columns.length) throw new Error('bc:invalidArgument');
  const c = compile(b, paramValues(b, {}, info), info);
  return run(queryConn(x).dbOf(b.source, false), `SELECT 1 FROM (${c.sql}) WHERE "c${column}" = ? COLLATE NOCASE LIMIT 1`, [...c.params, value]).length > 0;
}

/** A lookup list through a query or SQL Row Source (A2-R18): its columns and its first `limit` rows, in the query's order.
 *  bc:missingParameter when it has parameters (a list asks none, as in a datasheet). */
export function sourceLookupRows(db: DatabaseSync, ref: QueryRef, limit: number, info: LocaleInfo): { fields: SourceField[]; rows: SqlValue[][] } {
  const x = scopeOf(db);   // the session's catalog: a Row Source may be a linked table or a query over several sources
  const b = lookupSource(x, ref);
  const c = compile(b, paramValues(b, {}, info), info);
  return { fields: toSourceInfo(b).fields, rows: run(queryConn(x).dbOf(b.source, false), `SELECT ${b.columns.map((_, k) => `"c${k}"`).join(', ')} FROM (${c.sql}) LIMIT ${limit}`, c.params) };
}
