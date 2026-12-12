// The Append Only history of a Long Text field as an .accdb keeps it: a hidden column `VersionHistory_<GUID>` (a Long, the complex id) whose flat table
// holds, per version, `Modified_<GUID>` (local time), one memo column per Append Only field (a value only in the field that changed, Null in the others;
// an empty text is a version), an AutoNumber (the order) and a Long foreign key. Read once, never per row (the library's per-row reader is quadratic).
import { editedTable, type ComplexColumn } from './access-columns';
import { dateText } from './access';

/** Access keeps an empty version as one lone NUL character (only an exact match is the empty text; a text holding a NUL is kept) (measured on a real file, 2026-12-12): the version is the empty text. */
const NUL = '\u0000';
export interface HistoryRow { fk: number; order: number; at: string; values: Record<string, string | null> }
export type SpecialReader = Parameters<typeof editedTable>[1];

/** The versions of a table's hidden history column by complex id, in the order of the flat table's AutoNumber. Throws when the table is damaged. */
export function historyOf(reader: SpecialReader, col: ComplexColumn): Map<number, HistoryRow[]> {
  const flat = editedTable('flat', reader, col.flatPage, () => {});
  if (!flat) throw new Error('damaged hidden table');
  const cols = flat.getColumns();
  const when = cols.find((c) => /^modified_/i.test(c.name)), own = cols.find((c) => c.autoLong), fk = cols.find((c) => c.type === 'long' && !c.autoLong);
  const fields = cols.filter((c) => c.type === 'memo');
  if (!when || !own || !fk) throw new Error('no foreign key');
  const rows: HistoryRow[] = [];
  for (const r of flat.getData({ columns: [when.name, own.name, fk.name, ...fields.map((f) => f.name)] })) {
    const id = r[fk.name], d = r[when.name];
    if (typeof id !== 'number' || !(d instanceof Date || typeof d === 'string')) continue;
    rows.push({ fk: id, order: Number(r[own.name]), at: dateText(d), values: Object.fromEntries(fields.map((f) => [f.name, typeof r[f.name] === 'string' ? (r[f.name] === NUL ? '' : r[f.name] as string) : null])) });
  }
  rows.sort((a, b) => a.order - b.order);
  const out = new Map<number, HistoryRow[]>();
  for (const r of rows) (out.get(r.fk) ?? out.set(r.fk, []).get(r.fk)!).push(r);
  return out;
}
