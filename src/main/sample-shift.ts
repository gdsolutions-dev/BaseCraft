import type { DatabaseSync } from 'node:sqlite';

const DAY = 86_400_000;
const dayNumber = (s: string) => Date.parse(`${s}T00:00:00Z`) / DAY;

/** Local calendar day of `d` as YYYY-MM-DD. */
export const localDay = (d: Date = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** A sample base records the day its dates were built around (bc_meta `sample_built_day`). A copy made from it moves every Date/Time value of its own tables
 *  by the days elapsed since, keeping the time part, so "this month" and "overdue" read as they were meant to; the key is then removed (done once).
 *  Linked tables and bc_ tables are untouched; text and number columns are never touched. One UPDATE per column. Returns the shift in days (0: nothing moved). */
export function shiftSampleDates(db: DatabaseSync, today: string = localDay()): number {
  const row = db.prepare("SELECT value FROM bc_meta WHERE key = 'sample_built_day'").get() as { value: string } | undefined;
  if (!row) return 0;
  const built = /^\d{4}-\d\d-\d\d$/.test(row.value) ? dayNumber(row.value) : NaN;
  const delta = Number.isNaN(built) ? 0 : Math.round(dayNumber(today) - built);
  db.exec('BEGIN');
  try {
    if (delta !== 0) {
      const linked = new Set((db.prepare('SELECT name FROM bc_links').all() as { name: string }[]).map((l) => l.name.toLowerCase()));
      const mod = `'${delta > 0 ? '+' : ''}${delta} days'`;
      for (const f of db.prepare('SELECT table_name, field_name, props FROM bc_fields').all() as { table_name: string; field_name: string; props: string }[]) {
        if (linked.has(f.table_name.toLowerCase()) || f.table_name.startsWith('bc_') || (JSON.parse(f.props) as { type?: string }).type !== 'dateTime') continue;
        const t = `"${f.table_name.replaceAll('"', '""')}"`, c = `"${f.field_name.replaceAll('"', '""')}"`;
        db.exec(`UPDATE ${t} SET ${c} = CASE length(${c}) WHEN 10 THEN date(${c}, ${mod}) ELSE datetime(${c}, ${mod}) END
          WHERE ${c} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]*' AND length(${c}) IN (10, 19)`);
      }
    }
    db.prepare("DELETE FROM bc_meta WHERE key = 'sample_built_day'").run();
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return delta;
}
