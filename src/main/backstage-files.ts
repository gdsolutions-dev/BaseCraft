// File › New (sample bases offered as templates) and File › Open (modification times of the recent files).
import { readdirSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { FILE_EXTENSION } from './db/file-format';

export interface Template { name: string; path: string }

/** The `.basecraft` files of `dir` (the shipped samples), by name; an absent folder gives none. */
export function listTemplates(dir: string): Template[] {
  try {
    return readdirSync(dir).filter((f) => f.toLowerCase().endsWith(FILE_EXTENSION)).sort((a, b) => a.localeCompare(b))
      .map((f) => ({ name: f.slice(0, -FILE_EXTENSION.length), path: join(dir, f) }));
  } catch { return []; }
}

const SLOW_MS = 2000;
/** Modification time of each path that `allowed` lists, null for the others and for a file that is gone. A share that does not answer
 *  gives null after 2 s: the list never waits on it. */
export function fileTimes(paths: unknown, allowed: (p: string) => boolean, statMs = (p: string) => stat(p).then((s) => s.mtimeMs)): Promise<(number | null)[]> {
  if (!Array.isArray(paths) || paths.length > 100) throw new TypeError('bc:invalidArgument');
  return Promise.all(paths.map((p) => {
    if (typeof p !== 'string' || !allowed(p)) return null;
    let timer: NodeJS.Timeout | undefined;
    return Promise.race([statMs(p).catch(() => null), new Promise<null>((r) => { timer = setTimeout(r, SLOW_MS, null); })]).finally(() => clearTimeout(timer));
  }));
}
