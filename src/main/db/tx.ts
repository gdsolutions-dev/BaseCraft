import { gateError, resyncGate } from './trigger-gate';
import type { DatabaseSync } from 'node:sqlite';

let busyRetries = 2;
let busyRetryMs = 250;

/** R7: the retries of a busy BEGIN IMMEDIATE, for this data process (one session per process). Default 2 × 250 ms. */
export function setBusyRetry(count: number, intervalMs: number): void {
  busyRetries = count;
  busyRetryMs = intervalMs;
}

const cell = new Int32Array(new SharedArrayBuffer(4));
/** The one synchronous sleep of the data process (Atomics.wait): R7's retries and presence.ts's settle wait (R5). */
export function sleepSync(ms: number): void {
  if (ms > 0) Atomics.wait(cell, 0, 0, ms);
}

export const isBusy = (e: unknown) => ((e as { errcode?: number })?.errcode ?? 0) % 256 === 5; // SQLITE_BUSY and its extended codes
/** A statement of the write that stayed busy past busy_timeout (another workstation's lock): bc:busy, as a busy BEGIN or COMMIT. */
export const busyOr = (e: unknown) => (isBusy(e) ? new Error('bc:busy') : isFull(e) ? new Error('bc:diskFull') : e);
/** SQLITE_FULL (and its extended codes): the disk, or the file's size limit, is full; SQLite has often undone the transaction already. */
export const isFull = (e: unknown) => ((e as { errcode?: number })?.errcode ?? 0) % 256 === 13;

/** BEGIN IMMEDIATE: the write lock is taken first (a busy file fails here, before any work). Busy after busy_timeout: retried
 *  busyRetries times busyRetryMs apart (the data process has nothing else to do meanwhile), then bc:busy. */
function begin(db: DatabaseSync): void {
  for (let i = 0; ; i++) {
    try {
      db.exec('BEGIN IMMEDIATE');
      own.set(db, { seen: false });
      return;
    } catch (e) {
      if (!isBusy(e)) throw e;
      if (i >= busyRetries) throw new Error('bc:busy');
      sleepSync(busyRetryMs);
    }
  }
}

/** A script's transaction (session.ts scriptTransaction): the first level is the write lock taken, the same BEGIN IMMEDIATE and retries. */
export const beginScriptTransaction = begin;

/** Run at the start of every write this process makes (inside a transaction or not): session.ts refuses it while a script's transaction was lost, and counts it as the script's activity. */
let writeHook: ((db: DatabaseSync) => void) | null = null;
export const setWriteHook = (fn: (db: DatabaseSync) => void): void => { writeHook = fn; };

/** Run when a base is opened for writing (before its migrations): text-keys.ts looks at what the file holds then. */
let afterOpen: ((db: DatabaseSync) => void) | null = null;
export const setAfterOpen = (fn: (db: DatabaseSync) => void): void => { afterOpen = fn; };
export const notifyOpen = (db: DatabaseSync): void => afterOpen?.(db);
const afterRollback: ((db: DatabaseSync) => void)[] = [];
/** A function run after every rollback of a connection (a full one, or a script's savepoint): each memory of what a rolled back write changed forgets it. */
export const setAfterRollback = (fn: (db: DatabaseSync) => void): void => { afterRollback.push(fn); };
/** A savepoint rolled back (a script's inner transaction): what text-keys.ts remembered since is forgotten as for a full rollback. */
export const notifyRollback = (db: DatabaseSync): void => { for (const f of afterRollback) f(db); };

/** Run before every SAVEPOINT of a transaction: what was noted of the writes so far is made (text-keys.ts flushes the sort keys), so that a rollback to the savepoint never takes back keys the notes no longer hold. */
const beforeSavepoint: ((db: DatabaseSync) => void)[] = [];
export const setBeforeSavepoint = (fn: (db: DatabaseSync) => void): void => { beforeSavepoint.push(fn); };
export const notifySavepoint = (db: DatabaseSync): void => { for (const f of beforeSavepoint) f(db); };

/** The connections inside a BEGIN IMMEDIATE of ours (the write lock is held: no other connection can commit until the end), and whether text-keys.ts has read the file's change counter since it began. */
const own = new WeakMap<DatabaseSync, { seen: boolean }>();
/** True from the second call on, inside such a transaction: the file cannot have been changed by another connection since the first. */
export function counterKnown(db: DatabaseSync): boolean {
  const s = own.get(db);
  if (!s || !db.isTransaction) return false;
  if (s.seen) return true;
  s.seen = true;
  return false;
}

function rollback(db: DatabaseSync): void {
  own.delete(db);
  for (const f of afterRollback) f(db);
  try { if (db.isTransaction) db.exec('ROLLBACK'); } catch { /* transaction déjà terminée, ou connexion fermée */ }
}

export const rollbackScriptTransaction = rollback;
/** Run before each COMMIT this process makes (text-keys.ts keeps its change stamp there). A throw rolls the write back. */
let beforeCommit: ((db: DatabaseSync) => void) | null = null;
export const setBeforeCommit = (fn: (db: DatabaseSync) => void): void => { beforeCommit = fn; };
/** For a commit that does not go through `commit` below (a table rebuild's own BEGIN IMMEDIATE): the same work, so that what the transaction leaves is stamped. */
export const runBeforeCommit = (db: DatabaseSync): void => beforeCommit?.(db);

/** COMMIT; a failed one is rolled back (no transaction is left open), a busy one reported bc:busy. */
function commit(db: DatabaseSync): void {
  try {
    if (!db.isTransaction) throw new Error('bc:diskFull');   // SQLite undid the transaction itself (a full disk): nothing was saved, and it must be said
    beforeCommit?.(db);
    db.exec('COMMIT');
    own.delete(db);
  } catch (e) {
    rollback(db);
    throw busyOr(e);
  }
}

export const commitScriptTransaction = commit;

/** Exécute fn atomiquement. Outside a transaction: BEGIN IMMEDIATE (busy after busy_timeout: retried, then bc:busy) … COMMIT
 *  (busy: ROLLBACK, bc:busy; fn failing busy too). Inside one: SAVEPOINT bcx_w, which only undoes its own work. */
export function inTransaction<T>(db: DatabaseSync, fn: () => T): T {
  writeHook?.(db); resyncGate(db);
  if (!db.isTransaction) {
    begin(db);
    let r: T;
    try { r = fn(); } catch (e) { rollback(db); throw busyOr(gateError(db, e)); }
    commit(db);
    return r;
  }
  notifySavepoint(db);
  db.exec('SAVEPOINT bcx_w');
  try {
    const r = fn();
    if (!db.isTransaction) throw new Error('bc:diskFull');   // the transaction is gone: SQLite undid it
    db.exec('RELEASE bcx_w');
    return r;
  } catch (e) {
    try { db.exec('ROLLBACK TO bcx_w; RELEASE bcx_w'); } catch { /* transaction déjà terminée par SQLite */ }
    notifyRollback(db);   // what was read of the work undone (a structure kept, text keys) is forgotten, whoever undid it
    throw gateError(db, e);
  }
}

/** inTransaction pour un travail qui rend la main (import long, avec progression) : la transaction reste ouverte entre deux
 *  étapes. Aucune autre écriture ne s'intercale : le processus de données exécute
 *  les appels de la session un à un (db-host/host.ts). */
export async function inTransactionAsync<T>(db: DatabaseSync, fn: () => Promise<T>): Promise<T> {
  writeHook?.(db); resyncGate(db);
  if (!db.isTransaction) {
    begin(db);
    let r: T;
    try { r = await fn(); } catch (e) { rollback(db); throw busyOr(gateError(db, e)); }
    commit(db);
    return r;
  }
  notifySavepoint(db);
  db.exec('SAVEPOINT bcx_w');
  try {
    const r = await fn();
    if (!db.isTransaction) throw new Error('bc:diskFull');   // the transaction is gone: SQLite undid it
    db.exec('RELEASE bcx_w');
    return r;
  } catch (e) {
    try { db.exec('ROLLBACK TO bcx_w; RELEASE bcx_w'); } catch { /* transaction déjà terminée, ou connexion fermée */ }
    notifyRollback(db);   // what was read of the work undone (a structure kept, text keys) is forgotten, whoever undid it
    throw gateError(db, e);
  }
}
