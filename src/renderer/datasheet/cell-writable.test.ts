import { describe, expect, it } from 'vitest';
import type { SourceInfo } from '../../shared/record-source';
import { cellWritable, columnMayWrite } from './cell-writable';

// A LEFT JOIN B: A.ID is the join field of the "one" table (read-only on a matched row), y is B's own field
const info = {
  updatable: true, keyTable: 'B', parameters: [],
  fields: [{ name: 'ID', origin: { table: 'A', field: 'ID' } }, { name: 'x', origin: { table: 'A', field: 'x' } }, { name: 'y', origin: { table: 'B', field: 'y' } }],
  tables: [{ table: 'B', readOnly: [] }, { table: 'A', readOnly: ['ID'], joined: ['ID'], via: 0 }],
} as unknown as SourceInfo;
const src = { info, editable: [false, true, true] };

describe('cellWritable: every write path asks the row, not only the column', () => {
  it('a join field is writable on a row without its key record only', () => {
    expect(cellWritable(src, 0, 1)).toBe(false);          // a matched row
    expect(cellWritable(src, 0, undefined)).toBe(false);  // a row not loaded: the column's rule
    expect(cellWritable(src, 0, null)).toBe(false);       // the new record
    expect(cellWritable(src, 0, '~1:2')).toBe(true);      // the row of A 2, no B
    expect(cellWritable(src, 0, '~0:2')).toBe(false);     // no key record before the key table itself
    expect(cellWritable(src, 1, 1)).toBe(true);
    expect(cellWritable(src, 2, '~1:2')).toBe(true);
  });
  it('a column is listed for a search when some row may take it', () => {
    expect(columnMayWrite(src, 0)).toBe(true);
    expect(columnMayWrite({ info, editable: [false, true, true] }, 1)).toBe(true);
    expect(columnMayWrite({ info: { ...info, tables: [{ table: 'B', readOnly: [] }, { table: 'A', readOnly: ['ID'] }] } as unknown as SourceInfo, editable: [false, true, true] }, 0)).toBe(false);
  });
});
