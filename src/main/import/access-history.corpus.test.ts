// The Append Only history read from real Access files (opt-in: APPEND_ONLY_CORPUS lists .accdb paths, separated by ';'; skipped when unset or absent).
// Each file is imported whole into a memory base and every table's versions are counted.
import { existsSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { localeInfo } from '../../shared/locale-format';
import { registerFunctions, SYSTEM_DDL } from '../db/file-format';
import { openAccess } from '../links/access';
import { importAccess } from './access-import';
import { readFileStructure } from './access-file-structure';

// What the three known files hold (counts and the first version, with its exact date); another file only has to give some versions.
const KNOWN: Record<string, { count: number; first: { tbl: string; fld: string; k: string; at: string; v: string } }> = {
  'baseexemple_pipelinesdesventes_data.accdb': { count: 6, first: { tbl: 'Opportunités', fld: 'Commentaires', k: '[1]', at: '2026-12-12 01:11:50', v: 'Commentaires 1' } },
  'baseexemple_suividesbiens_data.accdb': { count: 6, first: { tbl: 'Biens', fld: 'Commentaires', k: '[1]', at: '2026-12-12 01:11:32', v: 'Commentaires 1' } },
  'e1.accdb': { count: 11, first: { tbl: 'T', fld: 'Remarks', k: '[1]', at: '2026-12-12 13:36:40', v: 'first' } },
};
const files = (process.env.APPEND_ONLY_CORPUS ?? '').split(';').filter((f) => f && existsSync(f));

describe('the history of real Access files', () => {
  it.skipIf(files.length === 0)('AppendOnly is decoded from LvProp, versions are read, dates are local', async () => {
    for (const file of files) {
      const r = openAccess(file);
      const structure = { tables: readFileStructure(r, readFileSync(file)) ?? [], manifest: {} } as never;
      const front = new DatabaseSync(':memory:'); registerFunctions(front); for (const ddl of SYSTEM_DDL) front.exec(ddl);
      const names = r.getTableNames().filter((n) => !/^MSys/i.test(n));
      const res = await importAccess({ front, r, jet3: false, source: file, tables: names.map((n) => ({ remote: n, name: n })), linked: [], info: localeInfo('fr-FR'), tick: async () => {}, stopped: () => false, structure });
      expect(res.ok).toBe(true);
      if (res.ok) expect(res.report.lines.some((l) => l.code === 'fieldSkipped' && /^VersionHistory_/.test(l.part ?? ''))).toBe(false);
      const rows = front.prepare(`SELECT name FROM sqlite_master WHERE name = 'bc_history'`).all().length
        ? front.prepare('SELECT tbl, fld, k, at, v FROM bc_history ORDER BY id').all() as { tbl: string; fld: string; k: string; at: string; v: string }[] : [];
      console.log(`${file}: ${rows.length} versions; sample: ${JSON.stringify(rows[0])}`);
      expect(rows.length).toBeGreaterThan(0);
      const known = KNOWN[file.split(/[\\/]/).pop()!.toLowerCase()];
      if (!known) throw new Error(`no expected values in KNOWN for ${file}`);
      expect(rows.length).toBe(known.count); expect(rows[0]).toEqual(known.first);
      expect(rows.every((v) => /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(v.at))).toBe(true);
    }
  });
});
