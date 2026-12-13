// Stored sort keys of the indexed Short Text fields. A text sorts by BaseCraft's rule (the base's sort order: case, accents, ß/ss...), computed per row by the
// JavaScript functions bc_skey (sort key) then bc_gkey (equality key, the tie-break), so SQLite can never walk the field's own index to answer ORDER BY: it sorts every row.
// The keys are kept here as plain data any tool can read (the schema holds no bc_* function): table `bc_sortkeys`, one row per row of a covered field,
// `(tbl, fld, n, sk, gk, rid)`: n = 0 for a Null (sk = gk = ''), 1 for a text; sk and gk are what bc_skey and bc_gkey return, so ORDER BY n, sk, gk, rid
// through its index is the sort BaseCraft makes (Null first ascending). The write layer keeps it in each write's own transaction (the hooks of text-keys.ts) and
// the commit counter of text-keys.ts (bc_keys_state) tells when another program wrote: then the keys are not served until they are built again.
// A result never depends on the table: whatever cannot be trusted (no table, no rule, another sort order, a table marked dirty, a page that fails its check) is
// answered by the plain ORDER BY, as before.
import type { DatabaseSync } from 'node:sqlite';
import { quoteIdent, sameName, type TableDesign } from '../../shared/field-types';
import type { SortOrderId } from '../../shared/sort-orders';
import { readSortOrder } from './sort-order';
import { registeredOrder } from './file-format';
import { foreignKeys, hasRealRowid, refColumns } from './schema';
import { ctx, ensureState, hasState, headerCounter, isDirty, q, setProp } from './text-keys';

const TABLE = 'bc_sortkeys';
const sqlTable = (db: DatabaseSync): boolean => !!q(db, `SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?`).get(TABLE);
/** Whether any table of the file has a sort rule (a base, or a table, without one pays nothing for the keys); kept with the rules of the connection. */
const ANY = '\u0000any';
export function hasSortTable(db: DatabaseSync): boolean {
  const rules = ctx(db).rules;
  let hit = rules.get(ANY);
  if (!hit) {
    hit = sqlTable(db) && q(db, `SELECT 1 FROM bc_tables WHERE props LIKE '%"sortKeys"%' LIMIT 1`).get() ? ['1'] : [];
    rules.set(ANY, hit);
  }
  return hit.length > 0;
}
const SSTATE = 'bc_sortkeys_state';
/**
 * A stamp of the sort keys' own: the file's commit counter as the last writer that knows sort keys left it. A program of an older BaseCraft keeps bc_keys_state in step with the
 * file at each commit (it knows no bc_sortkeys), so that counter alone cannot say the sort keys were followed; this one is written only here, in the transaction that stamps the other.
 */
export const stampSortKeys = (db: DatabaseSync, counter: number): void => {
  if (!hasSortTable(db)) return;
  const put = (): unknown => q(db, `INSERT INTO ${SSTATE} (id, counter, cookie) VALUES (1, ?1, ?2) ON CONFLICT (id) DO UPDATE SET counter = excluded.counter, cookie = excluded.cookie`).run(counter, schemaCookie(db));
  try { put(); } catch { db.exec(`DROP TABLE IF EXISTS ${SSTATE}`); createStamp(db); put(); } // a file made before the stamp existed, or by an earlier form of it
};
const createStamp = (db: DatabaseSync): void => { db.exec(`CREATE TABLE IF NOT EXISTS ${SSTATE} (id INTEGER PRIMARY KEY CHECK (id = 1), counter INTEGER NOT NULL, cookie INTEGER NOT NULL)`); };
/**
 * The file's schema cookie goes with the counter: a Compact or a copy (VACUUM INTO) of an older BaseCraft restarts the counter, which then climbs back to the stamped one by plain writes,
 * but the copy's cookie is the source's plus one, and a cookie never goes down, so the pair of a file that was compacted since can never be the stamped pair.
 */
const schemaCookie = (db: DatabaseSync): number => Number(Object.values(q(db, 'PRAGMA schema_version').get() as Record<string, unknown>)[0]);
/** Whether the sort keys were last written by a writer that knows them at the file's counter `cur` (true for a file without sort keys). */
export function sortStampMatches(db: DatabaseSync, cur: number | null): boolean {
  if (!hasSortTable(db)) return true;
  try {
    const s = q(db, `SELECT counter, cookie FROM ${SSTATE} WHERE id = 1`).get() as { counter: number; cookie: number } | undefined;
    return cur !== null && s !== undefined && s.counter === cur && s.cookie === schemaCookie(db);
  } catch { return false; }
}
const ensure = (db: DatabaseSync): void => {
  ensureState(db);
  createStamp(db);
  // sk and gk have no type: they hold exactly what the functions returned, compared byte by byte as the ORDER BY expression is
  db.exec(`CREATE TABLE IF NOT EXISTS ${TABLE} (tbl TEXT NOT NULL, fld TEXT NOT NULL, n INTEGER NOT NULL, sk NOT NULL, gk NOT NULL, rid INTEGER NOT NULL, PRIMARY KEY (tbl, fld, rid)) WITHOUT ROWID`);
  db.exec(`CREATE INDEX IF NOT EXISTS bc_sortkeys_ord ON ${TABLE} (tbl, fld, n, sk, gk, rid)`);
  db.exec(`CREATE INDEX IF NOT EXISTS bc_sortkeys_eq ON ${TABLE} (tbl, fld, n, gk)`); // the rows of a text equality: WHERE field = 'x'
};

/** The connection's functions are registered with an order that is not the file's own (a linked data file read in its front-end's order). */
const otherOrder = (db: DatabaseSync): boolean => { const r = registeredOrder(db); return r !== undefined && r !== appliedOrder(db); };

/** The base's applied sort order (cached with the rules of the connection: forgotten when another connection commits or a rule changes). */
function appliedOrder(db: DatabaseSync): SortOrderId {
  const c = ctx(db);
  let hit = c.rules.get('\u0000order');
  if (!hit) { hit = [readSortOrder(db).applied]; c.rules.set('\u0000order', hit); }
  return hit[0] as SortOrderId;
}

/** The rule of a table (bc_tables.props.sortKeys): the order its keys were made under and the fields that hold keys; null for a table without. */
export function sortRule(db: DatabaseSync, table: string): { order: SortOrderId; fields: string[] } | null {
  const c = ctx(db);
  const key = '\u0000s' + table;
  let hit = c.rules.get(key);
  if (!hit) {
    hit = [];
    const row = q(db, 'SELECT props FROM bc_tables WHERE name = ? LIMIT 1').get(table) as { props: string } | undefined;
    if (row) {
      try {
        const v = (JSON.parse(row.props) as { sortKeys?: { order?: unknown; fields?: unknown } }).sortKeys;
        if (v && typeof v.order === 'string' && Array.isArray(v.fields)) hit = [v.order, ...v.fields.filter((x): x is string => typeof x === 'string')];
      } catch { hit = []; }
    }
    c.rules.set(key, hit);
  }
  return hit.length > 1 ? { order: hit[0] as SortOrderId, fields: hit.slice(1) } : null;
}
function setSortRule(db: DatabaseSync, table: string, rule: { order: SortOrderId; fields: string[] } | null): void {
  setProp(db, table, 'sortKeys', rule ?? undefined);
  ctx(db).rules.delete('\u0000s' + table);
  ctx(db).rules.delete(STALE); ctx(db).rules.delete(ANY);
}
/** The rule's order is not the applied one (the base changed its sort order, or another tool did): the keys are built again. */
export const sortRebuildNeeded = (db: DatabaseSync, table: string): boolean => { const r = sortRule(db, table); return r !== null && r.order !== appliedOrder(db); };

/**
 * The fields of `design` that get stored sort keys: Short Text only (Access indexes neither Long Text nor Hyperlink, so there is no index to serve, and
 * their keys have no bound) that are indexed (yes, duplicates or not), the primary key (or the first field of a composite one) or the first field of an index.
 */
export function sortKeyFields(design: TableDesign): string[] {
  const out: string[] = [];
  const add = (name: string): void => { const fd = design.fields.find((f) => sameName(f.name, name)); if (fd && fd.props.type === 'shortText' && !out.includes(fd.name)) out.push(fd.name); };
  const pk = design.fields.filter((f) => f.props.primaryKey);
  if (pk.length) add(pk[0]!.name);
  for (const fd of design.fields) if (fd.props.indexed !== 'no' && (!fd.props.primaryKey || pk.length === 1)) add(fd.name);
  for (const ix of design.indexes ?? []) if (ix.fields.length > 0) add(ix.fields[0]!.name);
  return out;
}

// The statements below compute the keys by the registered functions of the connection (the very ones an ORDER BY calls), in SQL: an INSERT ... SELECT, never a
// second implementation of the keys. A value that is not a text nor Null (another tool wrote a number in the column) has no key: NOT NULL refuses it, the field goes unserved.
const keyCols = (col: string): string => `CASE WHEN ${col} IS NULL THEN 0 ELSE 1 END, CASE typeof(${col}) WHEN 'text' THEN bc_skey(${col}) WHEN 'null' THEN '' END, CASE typeof(${col}) WHEN 'text' THEN bc_gkey(${col}) WHEN 'null' THEN '' END`;
const insertSql = (table: string, field: string, replace: boolean, where: string): string =>
  `INSERT ${replace ? 'OR REPLACE ' : ''}INTO ${TABLE} (tbl, fld, n, sk, gk, rid) SELECT ?, ?, ${keyCols(quoteIdent(field))}, rowid FROM ${quoteIdent(table)}${where}`;

/** A key that could not be kept: the table is marked dirty (in memory and, when the connection can write, in the file): not served, built again at its next write. */
export function markSortDirty(db: DatabaseSync, table: string): void {
  counted.delete(db); // the next check counts again
  ctx(db).dirty.set(table, true);
  try { setProp(db, table, 'textKeysDirty', true); } catch { /* a read-only connection: this connection alone stops serving it */ }
}
/** Keeping the keys never fails a write: what goes wrong leaves the table dirty (not served) and the write stands. */
function guarded(db: DatabaseSync, table: string, fn: () => void): void {
  if (otherOrder(db)) { markSortDirty(db, table); return; } // this connection's functions follow another order than the file's: its keys would be wrong
  try { fn(); } catch { markSortDirty(db, table); }
}

/**
 * The table's keys made again from its rows (design saved, table created or copied, import, Compact and Repair, another program's writes taken in). A field whose
 * values cannot all be keyed is left out. Runs inside the caller's transaction; never throws for a key that cannot be built.
 */
export function applySortKeys(db: DatabaseSync, design: TableDesign): void {
  flushSortKeys(db);
  const fields = hasRealRowid(db, design) ? sortKeyFields(design) : [];
  const had = sortRule(db, design.name);
  if (otherOrder(db)) { if (had) markSortDirty(db, design.name); return; } // keys made here would follow the other order
  if (!fields.length) {
    if (had) { if (sqlTable(db)) db.prepare(`DELETE FROM ${TABLE} WHERE tbl = ?`).run(design.name); setSortRule(db, design.name, null); }
    return;
  }
  roomForKeys(db);
  ensure(db);
  db.prepare(`DELETE FROM ${TABLE} WHERE tbl = ?`).run(design.name);
  const built: string[] = [];
  for (const f of fields) {
    try { db.prepare(insertSql(design.name, f, false, '')).run(design.name, f); built.push(f); } catch { db.prepare(`DELETE FROM ${TABLE} WHERE tbl = ? AND fld = ?`).run(design.name, f); }
  }
  setSortRule(db, design.name, built.length ? { order: appliedOrder(db), fields: built } : null);
}

const fieldsWritten = (rule: { fields: string[] }, written?: readonly string[]): string[] => (written ? rule.fields.filter((f) => written.some((w) => sameName(w, f))) : rule.fields);

// A write notes the rows whose keys it touched; the keys are made for all of them at once, by one statement per field and chunk, before the transaction commits (setBeforeCommit
// in text-keys.ts) or before anything reads them: the keys are those of the rows as they are THEN (the same statement as a rebuild), so a row written twice, rolled back to a
// savepoint or deleted meanwhile needs no care. One statement for 70,000 rows costs a tenth of 70,000 statements.
interface Pending { rows: Set<number>; gone: Set<number> }
const pending = new WeakMap<DatabaseSync, Map<string, Pending>>();
const FLUSH_AT = 20000;
const note = (db: DatabaseSync, table: string, field: string, rowid: number, gone: boolean): void => {
  let m = pending.get(db);
  if (!m) pending.set(db, (m = new Map()));
  const k = JSON.stringify([table, field]);
  let p = m.get(k);
  if (!p) m.set(k, (p = { rows: new Set(), gone: new Set() }));
  p.rows.add(rowid);
  if (gone) p.gone.add(rowid);
  if (p.rows.size >= FLUSH_AT || !db.isTransaction) flushOne(db, k, p); // outside a transaction nothing will flush it before the statement's commit
};
/** A statement over many rows runs with a cache that holds the key indexes: with the default 2 MB, the random inserts of a big index read pages again and again (3 times slower). */
const roomy = new WeakSet<DatabaseSync>();
const BIG_CACHE_KIB = 65536;
function roomForKeys(db: DatabaseSync): void {
  if (roomy.has(db)) return;
  roomy.add(db);
  try {
    const cur = Number((db.prepare('PRAGMA cache_size').get() as { cache_size: number }).cache_size);
    if (cur > -BIG_CACHE_KIB && !(cur > 0 && cur * 4 >= BIG_CACHE_KIB)) db.exec(`PRAGMA cache_size = -${BIG_CACHE_KIB}`);
  } catch { /* a connection that refuses the pragma keeps its cache */ }
}
function flushOne(db: DatabaseSync, key: string, p: Pending): void {
  const m = pending.get(db);
  m?.delete(key);
  if (!p.rows.size) return;
  const [table, field] = JSON.parse(key) as [string, string];
  if (!sortRule(db, table)) return; // the table was dropped, or lost its rule, since the note: nothing to keep
  guarded(db, table, () => {
    roomForKeys(db);
    const rows = [...p.rows].sort((x, y) => x - y), gone = [...p.gone];
    for (const ids of chunks(gone, FLUSH_AT)) q(db, `DELETE FROM ${TABLE} WHERE tbl = ?1 AND fld = ?2 AND rid IN (SELECT value FROM json_each(?3)) AND rid NOT IN (SELECT rowid FROM ${quoteIdent(table)} WHERE rowid IN (SELECT value FROM json_each(?3)))`).run(table, field, JSON.stringify(ids));
    for (const ids of chunks(rows, FLUSH_AT)) q(db, insertSql(table, field, true, ' WHERE rowid IN (SELECT value FROM json_each(?))')).run(table, field, JSON.stringify(ids));
  });
}
/** The notes of a rolled back write (a full rollback, or a script's savepoint: every note before a savepoint was flushed when it was set, so what is left was made after it). */
export const forgetSortNotes = (db: DatabaseSync): void => { pending.delete(db); };
/** The keys of the rows noted so far are made (before the transaction commits, and before a read of the keys). A note is never dropped: the keys are those of the rows as they are now. */
export function flushSortKeys(db: DatabaseSync): void {
  const m = pending.get(db);
  if (!m || m.size === 0) return;
  for (const [k, p] of [...m]) flushOne(db, k, p);
}

/** A row just inserted, or written (`written`: the fields the write names; absent: every keyed field): its keys, from what the table holds now. */
export function recordSortRow(db: DatabaseSync, table: string, rowid: number, written?: readonly string[]): void {
  const rule = sortRule(db, table);
  if (!rule) return;
  if (otherOrder(db)) { markSortDirty(db, table); return; }
  for (const f of fieldsWritten(rule, written)) note(db, table, f, rowid, false);
}
/** A row whose number changed (its key is the rowid): its keys follow it. */
export function moveSortRow(db: DatabaseSync, table: string, from: number, to: number): void {
  const rule = sortRule(db, table);
  if (!rule || from === to) return;
  if (otherOrder(db)) { markSortDirty(db, table); return; }
  for (const f of rule.fields) { note(db, table, f, from, true); note(db, table, f, to, true); }
}
/** The rows of a text file import after `after` (the largest rowid before it): their keys, set-based (the fast lane writes no key per row). */
export function catchUpSortKeys(db: DatabaseSync, design: TableDesign, after: number): void {
  const rule = sortRule(db, design.name);
  if (!rule) return;
  flushSortKeys(db);
  guarded(db, design.name, () => { roomForKeys(db); for (const f of rule.fields) db.prepare(insertSql(design.name, f, true, ' WHERE rowid > ?')).run(design.name, f, after); });
}

const chunks = <T>(xs: readonly T[], n: number): T[][] => { const out: T[][] = []; for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n)); return out; };
/** Rows just deleted from `table`: their keys go. */
export function dropSortRows(db: DatabaseSync, table: string, rowids: number[]): void {
  const rule = sortRule(db, table);
  if (!rule) return;
  if (otherOrder(db)) { markSortDirty(db, table); return; }
  for (const f of rule.fields) for (const id of rowids) note(db, table, f, id, true);
}
/** Rows a cascade rewrote: their keys again from what they hold now. */
export function refreshSortRows(db: DatabaseSync, design: TableDesign, rowids: number[]): void {
  const rule = sortRule(db, design.name);
  if (!rule) return;
  if (otherOrder(db)) { markSortDirty(db, design.name); return; }
  for (const f of rule.fields) for (const id of rowids) note(db, design.name, f, id, true);
}
/** A table renamed (to) or dropped (null): its keys follow or go. The rule is a property of the table's row and goes with it. */
export function moveSortRows(db: DatabaseSync, from: string, to: string | null): void {
  flushSortKeys(db);
  const rules = ctx(db).rules;
  rules.delete(STALE); rules.delete(ANY); rules.delete('\u0000s' + from); if (to !== null) rules.delete('\u0000s' + to); // the cached rule is by table name
  if (!sqlTable(db)) return;
  if (to === null) db.prepare(`DELETE FROM ${TABLE} WHERE tbl = ?`).run(from);
  else db.prepare(`UPDATE ${TABLE} SET tbl = ? WHERE tbl = ?`).run(to, from);
}
/** Keys of tables that no longer exist. */
export function purgeSortKeys(db: DatabaseSync): void {
  if (!sqlTable(db)) return;
  db.exec(`DELETE FROM ${TABLE} WHERE tbl NOT IN (SELECT name FROM sqlite_master WHERE type = 'table')`);
}
/** A write of `table` that a SET NULL / SET DEFAULT key (or a renumbering) carries into other tables' text values: their keys are not followed row by row, those tables are rebuilt before they are served again. */
/** The SET NULL / SET DEFAULT keys whose child has a sort rule, kept while the rules are (a write calls this once per row). */
const STALE = '\u0000stale';
const staleKeys = new WeakMap<DatabaseSync, ReturnType<typeof foreignKeys>>();
function nullingKeys(db: DatabaseSync): ReturnType<typeof foreignKeys> {
  const rules = ctx(db).rules;
  let list = rules.has(STALE) ? staleKeys.get(db) : undefined;
  if (!list) {
    list = foreignKeys(db).filter((k) => (k.onDelete === 'SET NULL' || k.onDelete === 'SET DEFAULT' || k.onUpdate === 'SET NULL' || k.onUpdate === 'SET DEFAULT') && sortRule(db, k.child) !== null);
    staleKeys.set(db, list); rules.set(STALE, []);
  }
  return list;
}
export function staleSortChildren(db: DatabaseSync, tables: string[], kind: 'onDelete' | 'onUpdate', extra: string[] = [], changed: string[] | null = null, rowids: number[] | null = null): void {
  if (!sqlTable(db)) return;
  const hit = new Set(extra);
  for (const k of nullingKeys(db)) {
    const parent = tables.find((t) => sameName(t, k.parent));
    if (parent === undefined || (k[kind] !== 'SET NULL' && k[kind] !== 'SET DEFAULT') || !sortRule(db, k.child)) continue;
    const to = refColumns(db, k, parent);
    if (changed && !to.some((c) => changed.some((n) => sameName(n, c)))) continue; // an update that changes no referenced field
    if (rowids && sameName(parent, tables[0]!)) { // a delete: only when a row of the child holds one of the deleted keys
      const ids = rowids.slice(0, 5000);
      const used = db.prepare(`SELECT 1 FROM ${quoteIdent(k.child)} WHERE (${k.from.map(quoteIdent).join(', ')}) IN (SELECT ${to.map(quoteIdent).join(', ')} FROM ${quoteIdent(parent)} WHERE rowid IN (SELECT value FROM json_each(?))) LIMIT 1`).get(JSON.stringify(ids));
      if (!used && rowids.length <= 5000) continue;
    }
    hit.add(k.child);
  }
  for (const t of hit) if (sortRule(db, t)) markSortDirty(db, t);
}
/** Compact may renumber rowids, a new sort order changes every key: every table's keys are made again. */
export function rebuildAllSortKeys(db: DatabaseSync, design: (table: string) => TableDesign): void {
  if (!sqlTable(db)) return;
  for (const t of (db.prepare('SELECT name FROM bc_tables').all() as { name: string }[])) if (sortRule(db, t.name)) applySortKeys(db, design(t.name));
}

// ---- Reading --------------------------------------------------------------------------------------------------------------------------

/** What a connection last found good, by table and field: the stamp of the connection's writes (and others') at that time. */
const checked = new WeakMap<DatabaseSync, Map<string, string>>();
/** The count of keys against the rows is compared once per state of the file by other connections (data_version) and not after every write of this one: its writers keep the keys, and a failed key marks the table dirty (which clears this). */
const counted = new WeakMap<DatabaseSync, Map<string, string>>();
const EDGE = 24;
/**
 * A hole or an extra key in the middle of the table, or a key that is not its value's (a write that kept none), is not seen by the ends: once per state of the file the key
 * count is compared with the row count (a count of the narrow index) and the keys at both ends of the order are compared with their rows' values (the rows a first or a last
 * page reads). A key from the middle of the order is trusted (the datasheet checks every row it reads; a query does not). A mismatch leaves the table dirty.
 */
function verified(db: DatabaseSync, table: string, field: string): boolean {
  const one = (sql: string): number => Number(Object.values(q(db, sql).get() as Record<string, unknown>)[0]);
  const stamp = `${one('SELECT total_changes()')}:${one('PRAGMA data_version')}`;
  let memo = checked.get(db);
  if (!memo) checked.set(db, (memo = new Map()));
  const key = JSON.stringify([table, field]);
  if (memo.get(key) === stamp) return true;
  let cm = counted.get(db);
  if (!cm) counted.set(db, (cm = new Map()));
  const dv = String(one('PRAGMA data_version'));
  const t = quoteIdent(table), f = quoteIdent(field);
  let ok = cm.get(key) === dv || (q(db, `SELECT (SELECT count(*) FROM ${TABLE} WHERE tbl = ?1 AND fld = ?2) = (SELECT count(*) FROM ${t}) AS ok`).get(table, field) as { ok: number }).ok === 1;
  const edge = (dir: 'ASC' | 'DESC'): boolean => (q(db, `SELECT count(*) AS bad FROM (SELECT rid, n, sk, gk FROM ${TABLE} WHERE tbl = ?1 AND fld = ?2 ORDER BY n ${dir}, sk ${dir}, gk ${dir}, rid ${dir} LIMIT ${EDGE}) j
    LEFT JOIN ${t} r ON r.rowid = j.rid WHERE r.rowid IS NULL OR j.n IS NOT (r.${f} IS NOT NULL) OR (j.n = 1 AND (typeof(r.${f}) <> 'text' OR j.sk IS NOT bc_skey(r.${f}) OR j.gk IS NOT bc_gkey(r.${f})))`).get(table, field) as { bad: number }).bad === 0;
  ok = ok && edge('ASC') && edge('DESC');
  if (!ok) { markSortDirty(db, table); return false; }
  memo.set(key, stamp); cm.set(key, dv);
  return true;
}

/** Whether the keys of `field` of `table` may answer a sort now. */
export function sortKeysUsable(db: DatabaseSync, table: string, field: string): boolean {
  try {
    flushSortKeys(db);
    const rule = sortRule(db, table);
    if (!rule || !rule.fields.some((f) => sameName(f, field)) || rule.order !== appliedOrder(db) || otherOrder(db) || !sqlTable(db)) return false;
    const c = ctx(db);
    if (c.opened) { if (c.foreign) return false; } // BaseCraft's own connection: another program (or connection) committed since the counter was stamped
    else {
      if (c.ro === null) { // a connection that never ran the opening hook (read only): the stored counter must be the file's
        const s = hasState(db) ? (q(db, 'SELECT counter FROM bc_keys_state WHERE id = 1').get() as { counter: number } | undefined)?.counter : undefined;
        const cur = headerCounter(db);
        c.ro = s !== undefined && cur !== null && s === cur && sortStampMatches(db, cur);
      }
      if (!c.ro) return false;
    }
    if (isDirty(db, table)) return false;
    // the first and last rows of the table are the first and last keys' rows (a row added or removed at an end by a path that kept no key shows here, at the cost of two index reads)
    const e = q(db, `SELECT (SELECT min(rid) FROM ${TABLE} WHERE tbl = ?1 AND fld = ?2) AS a, (SELECT max(rid) FROM ${TABLE} WHERE tbl = ?1 AND fld = ?2) AS b, (SELECT min(rowid) FROM ${quoteIdent(table)}) AS c, (SELECT max(rowid) FROM ${quoteIdent(table)}) AS d`).get(table, field) as { a: number | null; b: number | null; c: number | null; d: number | null };
    if (!(e.a === e.c && e.b === e.d)) return false;
    return verified(db, table, field);
  } catch { return false; }
}

/** A position in the key order (what TOP n with its ties needs). */
export interface KeyBound { n: number; sk: unknown; gk: unknown }
export interface PageOptions {
  /** ties after the key (equal keys): `follow` the direction (a table datasheet: rowid DESC in a descending sort), or `asc` (a query: the rows' own order) */
  ties: 'follow' | 'asc';
  /** only the keys up to this one (in the order of the sort, itself included) */
  upTo?: KeyBound;
}
const orderBy = (dir: 'asc' | 'desc', ties: 'follow' | 'asc'): string =>
  dir === 'asc' ? 'n, sk, gk, rid' : ties === 'follow' ? 'n DESC, sk DESC, gk DESC, rid DESC' : 'n DESC, sk DESC, gk DESC, rid';

/**
 * The rowids of rows `offset` .. `offset + limit` of `table` sorted on `field`, read from the key index; undefined when the keys cannot answer (the caller reads the table as
 * it always did). The page is checked against the rows themselves: every key must be what bc_skey and bc_gkey give for the value the row holds now, and every row must be there.
 */
export function readKeyPage(db: DatabaseSync, table: string, field: string, dir: 'asc' | 'desc', offset: number, limit: number, o: PageOptions): number[] | undefined {
  if (!sortKeysUsable(db, table, field)) return undefined;
  try {
    const cut = o.upTo ? ` AND (n, sk, gk) ${dir === 'asc' ? '<=' : '>='} (?, ?, ?)` : '';
    const params = [table, field, ...(o.upTo ? [o.upTo.n, o.upTo.sk, o.upTo.gk] : []), limit, offset] as (string | number)[];
    const rows = q(db, `SELECT rid FROM ${TABLE} WHERE tbl = ? AND fld = ?${cut} ORDER BY ${orderBy(dir, o.ties)} LIMIT ? OFFSET ?`).all(...(params as never[])) as { rid: number | bigint }[];
    const ids = rows.map((r) => Number(r.rid));
    if (!ids.length) return ids;
    const col = `t.${quoteIdent(field)}`;
    const ok = q(db, `SELECT count(*) AS n FROM ${TABLE} k JOIN ${quoteIdent(table)} t ON t.rowid = k.rid WHERE k.tbl = ? AND k.fld = ? AND k.rid IN (SELECT value FROM json_each(?))
      AND CASE k.n WHEN 0 THEN ${col} IS NULL ELSE typeof(${col}) = 'text' AND k.sk IS bc_skey(${col}) AND k.gk IS bc_gkey(${col}) END`).get(table, field, JSON.stringify(ids)) as { n: number | bigint };
    if (Number(ok.n) !== ids.length) { ctx(db).dirty.set(table, true); return undefined; } // a key that is not its row's: this connection stops serving the table
    return ids;
  } catch { return undefined; }
}

/** Where TOP `top` of the sort ends: its last key (rows of equal key are all in) and how many rows that makes; undefined: the keys cannot answer. No bound: fewer rows than `top`, all of them. */
export function topCut(db: DatabaseSync, table: string, field: string, dir: 'asc' | 'desc', top: number): { total: number; bound?: KeyBound } | undefined {
  if (!sortKeysUsable(db, table, field)) return undefined;
  try {
    const at = q(db, `SELECT n, sk, gk FROM ${TABLE} WHERE tbl = ? AND fld = ? ORDER BY ${orderBy(dir, 'asc')} LIMIT 1 OFFSET ?`).get(table, field, Math.max(0, top - 1)) as { n: number; sk: unknown; gk: unknown } | undefined;
    if (!at || top < 1) return { total: top < 1 ? 0 : Number((q(db, `SELECT count(*) AS c FROM ${TABLE} WHERE tbl = ? AND fld = ?`).get(table, field) as { c: number | bigint }).c) };
    const bound: KeyBound = { n: Number(at.n), sk: at.sk, gk: at.gk };
    const c = q(db, `SELECT count(*) AS c FROM ${TABLE} WHERE tbl = ? AND fld = ? AND (n, sk, gk) ${dir === 'asc' ? '<=' : '>='} (?, ?, ?)`).get(table, field, bound.n, bound.sk as never, bound.gk as never) as { c: number | bigint };
    return { total: Number(c.c), bound };
  } catch { return undefined; }
}
