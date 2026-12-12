import { MAX_AMONG, MAX_AMONG_CHARS } from '../../shared/record-source';
import type { RowRef } from '../../shared/api';

/** The size one key takes in the list an Add-mode read sends (JSON: the key, its quotes and a comma). */
export const keyChars = (id: RowRef): number => String(id).length + 3;

/** Lists `id` among the records an Add-mode sheet shows, if the list stays within MAX_AMONG records and MAX_AMONG_CHARS: the list's new size, or null (the record is saved, not listed). */
export function keepKey(list: RowRef[], chars: number, id: RowRef, max = MAX_AMONG): number | null {
  const next = chars + keyChars(id);
  if (list.length >= max || next > MAX_AMONG_CHARS) return null;
  list.push(id);
  return next;
}

/** The read-by-key probe of an Add-mode opening, run once the parameter values are known: a source that cannot be read by key (bc:invalidArgument) is refused with the Add-mode message, any other error goes on as it is. */
export async function probeByKey(read: () => Promise<unknown>): Promise<void> {
  try { await read(); } catch (e) {
    throw (e instanceof Error ? e.message : String(e)).includes('bc:invalidArgument') ? new Error('bc:addModeUnavailable') : e;
  }
}
