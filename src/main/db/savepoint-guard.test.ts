import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// Sort-key notes are cleared on a rollback to a savepoint (sort-keys.ts forgetSortNotes): that is only right when every note made before the savepoint was flushed when it
// was set. A new SAVEPOINT site must call notifySavepoint(db) first (tx.ts), or be listed here with the reason it cannot hold a sort-key note.
const MAIN = path.resolve(__dirname, '..');
const HOOKED = ['db/tx.ts', 'session.ts', 'import/access-import.ts'];
const EXEMPT: Record<string, string> = {
  'query/materialize.ts': 'bcx_pull / bcx_copy insert raw rows into cache tables: they note no key and read no key between the savepoint and its release',
  'db/repair.ts': 'bc_fast works on the repaired copy of the file, which has no open session and no notes',
  'connectors/postgres/driver.ts': 'a server transaction of the PostgreSQL connector, not a SQLite connection of the base',
};
const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.ts') && !e.name.endsWith('.test.ts') ? [path.join(dir, e.name)] : []));

describe('every SAVEPOINT of the base flushes the sort-key notes first', () => {
  const files = walk(MAIN).map((p) => ({ rel: path.relative(MAIN, p).split(path.sep).join('/'), text: fs.readFileSync(p, 'utf8') })).filter((x) => /SAVEPOINT\s/.test(x.text));
  it('no file writes a SAVEPOINT without being listed', () => {
    const known = new Set([...HOOKED, ...Object.keys(EXEMPT)]);
    expect(files.map((x) => x.rel).filter((r) => !known.has(r))).toEqual([]);
  });
  it('a hooked file calls notifySavepoint at least once per SAVEPOINT statement', () => {
    for (const rel of HOOKED) {
      const text = files.find((x) => x.rel === rel)?.text ?? '';
      const sites = (text.match(/exec\(\s*[`'"]SAVEPOINT\s/g) ?? []).length;
      const hooks = (text.match(/\bnotifySavepoint\(/g) ?? []).length;
      expect(sites, rel).toBeGreaterThan(0);
      expect(hooks, rel).toBeGreaterThanOrEqual(sites);
    }
  });
});
