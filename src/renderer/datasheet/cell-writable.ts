import type { RowRef } from '../../shared/api';
import { keylessRow, writableColumn, type SourceInfo } from '../../shared/record-source';

/** A query's datasheet: its columns (`editable`: writableColumn, B4 R2). */
export type SourceShape = { info: SourceInfo; editable: boolean[] };

/** Whether column `col` of the query's row `rowid` may be written: its column is writable, or the row has no key record (an outer join) and the column is a join field its child side leaves free.
 *  Every path that writes a cell (typing, Delete, paste, replace) asks this, so none skips silently what typing allows. `rowid` undefined (row not loaded): the column's own rule. */
export const cellWritable = (src: SourceShape, col: number, rowid: RowRef | null | undefined): boolean => {
  if (src.editable[col]) return true;
  const kl = keylessRow(rowid);
  return !!kl && writableColumn(src.info, src.info.fields[col]?.name ?? '', kl);
};

/** Whether column `col` may be written on SOME row (a column to search or list before the rows are read: each row is then asked cellWritable). */
export const columnMayWrite = (src: SourceShape, col: number): boolean => src.editable[col] || writableColumn(src.info, src.info.fields[col]?.name ?? '', { at: Number.MAX_SAFE_INTEGER });
