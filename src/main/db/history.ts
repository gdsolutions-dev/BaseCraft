// bc_history: one dated version per Append Only field assigned in a write (D1: even with the same value), in the row's own transaction.
import type { DatabaseSync, StatementSync } from 'node:sqlite';
import type { FieldDef, TableDesign } from '../../shared/field-types';
import type { SqlValue } from '../../shared/coerce';
import { readRow } from './write-layer';
import { inTransaction, setAfterRollback } from './tx';
import { tableDesign } from './schema';
import { quoteIdent } from '../../shared/field-types';

export const appendOnlyFields = (d: TableDesign): FieldDef[] => d.fields.filter((fd) => fd.props.type === 'longText' && fd.props.appendOnly);
export const keyFields = (d: TableDesign): FieldDef[] => d.fields.filter((fd) => fd.props.primaryKey);
/** D5: the stored values of the key fields, in design order. */
export const keyText = (d: TableDesign, row: Record<string, unknown>): string => JSON.stringify(keyFields(d).map((k) => row[k.name]));
export const rowRecord = (d: TableDesign, row: SqlValue[]): Record<string, unknown> => Object.fromEntries(d.fields.map((fd, i) => [fd.name, row[i] ?? null]));

const seen = new WeakMap<DatabaseSync, { version: number; has: boolean }>();
const versionStmt = new WeakMap<DatabaseSync, StatementSync>();   // prepared once per connection, as schema.ts does
setAfterRollback((db) => { seen.delete(db); });   // a rolled-back CREATE leaves the memo stale
/** Is there a bc_history table? Kept until the schema changes (a rollback of its creation, a new connection's CREATE). */
export function hasHistory(db: DatabaseSync): boolean {
  let st = versionStmt.get(db);
  if (!st) versionStmt.set(db, (st = db.prepare('PRAGMA schema_version')));
  const version = Number((st.get() as { schema_version: number | bigint }).schema_version);
  let c = seen.get(db);
  if (c?.version !== version) seen.set(db, (c = { version, has: !!db.prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'bc_history'`).get() }));
  return c.has;
}

const pad = (n: number): string => String(n).padStart(2, '0');
/** The writer's local clock, `YYYY-MM-DD HH:MM:SS`. */
export const clock = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

export function ensure(db: DatabaseSync): void {
  if (hasHistory(db)) return;
  db.exec(`CREATE TABLE IF NOT EXISTS bc_history (id INTEGER PRIMARY KEY AUTOINCREMENT, tbl TEXT NOT NULL, fld TEXT NOT NULL, k TEXT NOT NULL, at TEXT NOT NULL, v TEXT NOT NULL)`);
  db.exec(`CREATE INDEX IF NOT EXISTS bc_history_row ON bc_history (tbl, fld, k, id)`);
}

/** One version per Append Only field present in `cols` (the stored values assigned by the write), keyed by the row as stored now. */
export function appendVersions(db: DatabaseSync, d: TableDesign, rowid: number, cols: Record<string, unknown>, at: string = clock()): void {
  const fields = appendOnlyFields(d).filter((fd) => Object.hasOwn(cols, fd.name));
  if (fields.length === 0) return;
  const row = readRow(db, d, rowid);
  if (!row) return;
  ensure(db);
  const k = keyText(d, rowRecord(d, row));
  const ins = db.prepare('INSERT INTO bc_history (tbl, fld, k, at, v) VALUES (?, ?, ?, ?, ?)');
  for (const fd of fields) ins.run(d.name, fd.name, k, at, String(cols[fd.name] ?? ''));
}

/** The row's key changed: its versions follow (those of a field turned off too). */
export function rekey(db: DatabaseSync, d: TableDesign, from: string, to: string): void {
  if (from === to || !hasHistory(db)) return;
  db.prepare('UPDATE bc_history SET k = ? WHERE tbl = ? AND k = ?').run(to, d.name, from);   // every field's, even one turned off (D2): they stay reachable
}

export function readVersions(db: DatabaseSync, table: string, field: string, k: string): { at: string; v: string }[] {
  if (!hasHistory(db)) return [];
  return db.prepare('SELECT at, v FROM bc_history WHERE tbl = ? AND fld = ? AND k = ? ORDER BY id').all(table, field, k) as { at: string; v: string }[];
}

// ---------- life cycle: the versions follow their row, their field and their table, and never outlive them ----------

export const hasVersions = (db: DatabaseSync, table: string): boolean => hasHistory(db) && !!db.prepare('SELECT 1 FROM bc_history WHERE tbl = ? LIMIT 1').get(table);

/** The rows of a table as `rowid -> keyText`, one read. */
export function keysByRowid(db: DatabaseSync, d: TableDesign): Map<number, string> {
  const keys = keyFields(d);
  const st = db.prepare(`SELECT rowid AS bc_rowid${keys.map((k) => `, ${quoteIdent(k.name)}`).join('')} FROM ${quoteIdent(d.name)}`);
  st.setReturnArrays(true);
  return new Map((st.all() as unknown as SqlValue[][]).map((r) => [Number(r[0]), keyText(d, Object.fromEntries(keys.map((k, i) => [k.name, r[i + 1]])))]));
}

/** Rows about to be deleted (read before the DELETE, with the rows a CASCADE removes): their versions go with them, every field's, even one turned off. */
export function deleteHistory(db: DatabaseSync, d: TableDesign, rows: Record<string, unknown>[]): void {
  if (!hasHistory(db)) return;
  const del = db.prepare('DELETE FROM bc_history WHERE tbl = ? AND k = ?');
  for (const r of rows) del.run(d.name, keyText(d, r));
}
/** The rows of `table` (by rowid) and of the tables a CASCADE reaches, as `deleteHistory` wants them; a table that cannot be read is left out (never delete on a doubt). */
export function historyOfRows(db: DatabaseSync, reach: [string, number[]][]): { design: TableDesign; rows: Record<string, unknown>[] }[] {
  const out: { design: TableDesign; rows: Record<string, unknown>[] }[] = [];
  for (const [name, ids] of reach) {
    try {
      const design = tableDesign(db, name);
      if (!keyFields(design).length || !hasVersions(db, design.name)) continue;
      out.push({ design, rows: ids.flatMap((id) => { const r = readRow(db, design, id); return r ? [rowRecord(design, r)] : []; }) });
    } catch { /* unreadable: its versions stay for Compact to judge */ }
  }
  return out;
}

export function moveHistory(db: DatabaseSync, from: string, to: string): void {
  if (hasHistory(db) && from !== to) db.prepare('UPDATE bc_history SET tbl = ? WHERE tbl = ?').run(to, from);
}
export function renameHistoryField(db: DatabaseSync, table: string, from: string, to: string): void {
  if (hasHistory(db) && from !== to) db.prepare('UPDATE bc_history SET fld = ? WHERE tbl = ? AND fld = ?').run(to, table, from);
}
export function dropHistoryField(db: DatabaseSync, table: string, field: string): number {
  return hasHistory(db) ? Number(db.prepare('DELETE FROM bc_history WHERE tbl = ? AND fld = ?').run(table, field).changes) : 0;
}
export function dropTableHistory(db: DatabaseSync, table: string): void {
  if (hasHistory(db)) db.prepare('DELETE FROM bc_history WHERE tbl = ?').run(table);
}
export function countHistory(db: DatabaseSync, table: string, field: string): number {
  return hasHistory(db) ? Number((db.prepare('SELECT count(*) AS n FROM bc_history WHERE tbl = ? AND fld = ?').get(table, field) as { n: number | bigint }).n) : 0;
}
/** Table copy with its data: the rows keep their key values, so their versions are copied as they are. */
export function copyHistory(db: DatabaseSync, from: TableDesign, to: string): void {
  if (hasHistory(db)) db.prepare('INSERT INTO bc_history (tbl, fld, k, at, v) SELECT ?, fld, k, at, v FROM bc_history WHERE tbl = ? ORDER BY id').run(to, from.name);
}

/** The versions of table `from` of another base, copied under the name `to` (their rows kept their key values). A source without bc_history copies none; `keep`: only these row keys. */
export function copyVersions(src: DatabaseSync, dst: DatabaseSync, from: string, to: string, keep?: ReadonlySet<string>): void {
  let versions: { fld: string; k: string; at: string; v: string }[];
  try { versions = src.prepare('SELECT fld, k, at, v FROM bc_history WHERE tbl = ? ORDER BY id').all(from) as typeof versions; } catch { return; }
  if (keep) versions = versions.filter((x) => keep.has(x.k));   // only the rows the copy inserted
  if (!versions.length) return;
  ensure(dst);
  const put = dst.prepare('INSERT INTO bc_history (tbl, fld, k, at, v) VALUES (?, ?, ?, ?, ?)');
  for (const x of versions) put.run(to, x.fld, x.k, x.at, x.v);
}

/** Compact's safety net: the versions of a row that no longer exists (deleted by another tool). A table or field that cannot be read is skipped whole. */
export function purgeOrphanHistory(db: DatabaseSync): void {
  if (!hasHistory(db)) return;
  const pairs = db.prepare('SELECT DISTINCT tbl, fld FROM bc_history').all() as { tbl: string; fld: string }[];
  const alive = new Map<string, Set<string> | null>();
  const del = db.prepare('DELETE FROM bc_history WHERE tbl = ? AND fld = ? AND k = ?');
  for (const { tbl, fld } of pairs) {
    if (!alive.has(tbl)) {
      try { const d = tableDesign(db, tbl); alive.set(tbl, keyFields(d).length ? new Set(keysByRowid(db, d).values()) : null); } catch { alive.set(tbl, null); }
    }
    const keys = alive.get(tbl);
    let known = false;
    try { known = !!keys && tableDesign(db, tbl).fields.some((fd) => fd.name === fld && fd.props.appendOnly); /* a field turned off keeps its versions (D2) */ } catch { /* unreadable */ }
    if (!keys || !known) continue;
    for (const { k } of db.prepare('SELECT DISTINCT k FROM bc_history WHERE tbl = ? AND fld = ?').all(tbl, fld) as { k: string }[]) if (!keys.has(k)) del.run(tbl, fld, k);
  }
}

/** alterTable, after the rebuild (rowids kept): dropped or retyped fields lose their versions, renamed ones keep them, and the versions follow a changed key definition.
 *  `before`: keysByRowid of the old rows, read before the rebuild (null: no versions). `rowids`: old rowid -> new rowid, exactly as the copy wrote them (a row it did not copy is absent).
 *  Off-state fields (Append Only turned off) keep theirs: D2. */
export function carryHistory(db: DatabaseSync, design: TableDesign, sources: (string | null)[], before: Map<number, string> | null, rowids?: Map<number, number>): void {
  if (!before) return;
  const renames: [string, string][] = [];
  for (const { fld } of db.prepare('SELECT DISTINCT fld FROM bc_history WHERE tbl = ?').all(design.name) as { fld: string }[]) {
    const i = sources.indexOf(fld);
    if (i < 0 || design.fields[i]!.props.type !== 'longText') dropHistoryField(db, design.name, fld);
    else if (design.fields[i]!.name !== fld) renames.push([fld, design.fields[i]!.name]);
  }
  renames.forEach(([from], i) => renameHistoryField(db, design.name, from, `\0${i}`));   // through a temporary name: a swap of two names must not merge them
  renames.forEach(([, to], i) => renameHistoryField(db, design.name, `\0${i}`, to));
  if (!rowids || !keyFields(design).length) return;
  const after = keysByRowid(db, design), moved = new Map<string, string>(), unplaced = new Set<string>();
  for (const [rowid, k] of before) {
    const to = rowids.get(rowid), n = to === undefined ? undefined : after.get(to);
    if (n === undefined) unplaced.add(k); else if (n !== k) moved.set(k, n);
  }
  // a row the copy did not write keeps its versions where they are; if another row now holds its old key they would be that row's: they go
  const claimed = new Set(after.values()), gone = [...unplaced].filter((k) => claimed.has(k));
  if (!moved.size && !gone.length) return;
  const up = db.prepare('UPDATE bc_history SET k = ? WHERE id = ?'), del = db.prepare('DELETE FROM bc_history WHERE id = ?');
  for (const { id, k } of db.prepare('SELECT id, k FROM bc_history WHERE tbl = ?').all(design.name) as { id: number | bigint; k: string }[]) {
    if (moved.has(k)) up.run(moved.get(k)!, id as number); else if (gone.includes(k)) del.run(id as number);
  }
}

/** D10: edits made where no version was recorded (an older BaseCraft, another tool). A row with at least one version whose text differs from its last one gets one
 *  version with the current text, dated now. Rows without versions are left alone (D3). Returns the versions added. */
export function repairHistory(db: DatabaseSync, designs: TableDesign[], at: string = clock()): number {
  if (!hasHistory(db)) return 0;
  // ponytail: a full read of each history table (its last versions) and of its rows at each opening; a stored marker if big tables make opening slow
  return inTransaction(db, () => {
    let n = 0;
    const ins = db.prepare('INSERT INTO bc_history (tbl, fld, k, at, v) VALUES (?, ?, ?, ?, ?)');
    for (const d of designs) {
      const fields = appendOnlyFields(d), keys = keyFields(d);
      if (!fields.length || !keys.length) continue;
      const last = new Map<string, string>();
      for (const r of db.prepare('SELECT fld, k, v FROM bc_history WHERE id IN (SELECT max(id) FROM bc_history WHERE tbl = ? GROUP BY fld, k)').all(d.name) as { fld: string; k: string; v: string }[]) last.set(`${r.fld}\0${r.k}`, r.v);
      if (!last.size) continue;
      const st = db.prepare(`SELECT ${[...keys, ...fields].map((fd) => quoteIdent(fd.name)).join(', ')} FROM ${quoteIdent(d.name)}`);
      st.setReturnArrays(true);
      for (const row of st.all() as unknown as SqlValue[][]) {
        const k = keyText(d, Object.fromEntries(keys.map((fd, i) => [fd.name, row[i]])));
        fields.forEach((fd, j) => {
          const prev = last.get(`${fd.name}\0${k}`), now = String(row[keys.length + j] ?? '');
          if (prev !== undefined && prev !== now) { ins.run(d.name, fd.name, k, at, now); n++; }
        });
      }
    }
    return n;
  });
}
