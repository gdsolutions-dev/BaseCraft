// The battery's memory: every tracked run is written to a BaseCraft base (Performance-history.basecraft), so its results are read, filtered and charted in
// BaseCraft itself. A run is compared with the median of the last REFERENCE_RUNS runs of the same PC, engine set and data.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createBaseFile, openBaseFile } from '../../../src/main/db/file-format';
import { saveObject } from '../../../src/main/db/objects';
import { createTable } from '../../../src/main/db/schema';
import { f, t } from '../../../src/shared/test-fixtures';

export const REFERENCE_RUNS = 5;
/** Slower is said only past both: a ratio alone shouts on 2 ms, a difference alone on a long export. */
export const SLOWER_RATIO = 1.5, SLOWER_MS = 20;

export interface Measure { scenario: string; family: string; origin: string; measure: string; ms: number | null /* null: error or timeout */; note?: string }
export interface Run { version: string; commit: string; pc: string; mode: string; data: string }
export interface Compared extends Measure { reference: number | null; slower: boolean }

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)]! : null; };
const key = (m: { scenario: string; measure: string }) => `${m.scenario}|${m.measure}`;

/** Each measure with its reference. A measure that failed and had a reference is a regression too. */
export function compare(measures: Measure[], reference: Map<string, number>): Compared[] {
  return measures.map((m) => {
    const ref = reference.get(key(m)) ?? null;
    return { ...m, reference: ref, slower: ref !== null && (m.ms === null || (m.ms > ref * SLOWER_RATIO && m.ms - ref > SLOWER_MS)) };
  });
}

/** The median of the last runs comparable to `run`, by scenario and measure; empty at the first run. */
export function readReference(file: string, run: Run): Map<string, number> {
  if (!existsSync(file)) return new Map();
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const ids = db.prepare('SELECT "ID" AS id FROM "Runs" WHERE "PC" = ? AND "Mode" = ? AND "Data" = ? ORDER BY "ID" DESC LIMIT ?').all(run.pc, run.mode, run.data, REFERENCE_RUNS).map((r) => Number(r.id));
    if (!ids.length) return new Map();
    const by = new Map<string, number[]>();
    for (const r of db.prepare(`SELECT "Scenario" AS scenario, "Measure" AS measure, "Milliseconds" AS ms FROM "Results" WHERE "Milliseconds" IS NOT NULL AND "Run" IN (${ids.join(', ')})`).all() as { scenario: string; measure: string; ms: number }[]) {
      const k = key(r); by.set(k, [...(by.get(k) ?? []), r.ms]);
    }
    return new Map([...by].map(([k, v]) => [k, median(v)!]));
  } finally { db.close(); }
}

const LAST = '(SELECT Max([ID]) FROM [Runs])';
const QUERIES: Record<string, string> = {
  '1 Slower in the last run': `SELECT [Scenario], [Measure], [Reference], [Milliseconds], [Ratio], [Family], [Origin], [Note] FROM [Results] WHERE [Slower] = True AND [Run] = ${LAST} ORDER BY [Ratio] DESC`,
  '2 Last run, slowest first': `SELECT [Scenario], [Measure], [Milliseconds], [Reference], [Ratio], [Family], [Origin], [Note] FROM [Results] WHERE [Run] = ${LAST} ORDER BY [Milliseconds] DESC`,
  '3 Every scenario over the runs': 'TRANSFORM Sum([R].[Milliseconds]) AS [Total] SELECT [R].[Scenario] FROM [Results] AS [R] INNER JOIN [Runs] AS [U] ON [R].[Run] = [U].[ID] GROUP BY [R].[Scenario] PIVOT Format([U].[ID], "0000") & " " & [U].[Commit]',
  '4 Total by run': 'SELECT [U].[ID], [U].[Started], [U].[Version], [U].[Commit], [U].[Mode], Sum([R].[Milliseconds]) AS [Total], Sum(IIf([R].[Slower], 1, 0)) AS [Slower] FROM [Runs] AS [U] INNER JOIN [Results] AS [R] ON [U].[ID] = [R].[Run] GROUP BY [U].[ID], [U].[Started], [U].[Version], [U].[Commit], [U].[Mode]',
};

/** Adds the run; the base is made at the first one. All or nothing. */
export function record(file: string, run: Run, results: Compared[], now = new Date()): number {
  if (!existsSync(file)) {
    createBaseFile(file, run.version);
    const { db } = openBaseFile(file, 'write', run.version);
    try {
      createTable(db, t('Runs', [f('ID', 'autoNumber'), f('Started', 'dateTime'), f('Version', 'shortText'), f('Commit', 'shortText'), f('PC', 'shortText', { size: 255 }), f('Mode', 'shortText'), f('Data', 'shortText', { size: 255 })]));
      createTable(db, t('Results', [f('ID', 'autoNumber'), f('Run', 'number', { numberSize: 'longInteger', indexed: 'yesDuplicates' }), f('Scenario', 'shortText'), f('Measure', 'shortText'), f('Milliseconds', 'number', { numberSize: 'double' }),
        f('Reference', 'number', { numberSize: 'double' }), f('Ratio', 'number', { numberSize: 'double' }), f('Slower', 'yesNo'), f('Family', 'shortText'), f('Origin', 'shortText', { size: 255 }), f('Note', 'longText')]));
      for (const [name, sql] of Object.entries(QUERIES)) { const r = saveObject(db, 'query', name, { formatVersion: '1.0', sql }, null); if (!r.ok) throw new Error(`query ${name}: ${r.reason}`); }
    } finally { db.close(); }
  }
  const { db } = openBaseFile(file, 'write', run.version);
  try {
    const p = (n: number) => String(n).padStart(2, '0');
    const at = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())} ${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}`;
    const r3 = (n: number | null) => (n === null ? null : Math.round(n * 1000) / 1000);
    db.exec('BEGIN IMMEDIATE');
    try {
      const id = Number(db.prepare('INSERT INTO "Runs" ("Started", "Version", "Commit", "PC", "Mode", "Data") VALUES (?, ?, ?, ?, ?, ?)').run(at, run.version, run.commit, run.pc, run.mode, run.data).lastInsertRowid);
      const ins = db.prepare('INSERT INTO "Results" ("Run", "Scenario", "Measure", "Milliseconds", "Reference", "Ratio", "Slower", "Family", "Origin", "Note") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      for (const m of results) ins.run(id, m.scenario, m.measure, r3(m.ms), r3(m.reference), m.ms !== null && m.reference ? r3(m.ms / m.reference) : null, m.slower ? 1 : 0, m.family, m.origin, m.note ?? null);
      db.exec('COMMIT');
      return id;
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  } finally { db.close(); }
}
