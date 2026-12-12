// The Append Only oracle (opt-in: Windows, Microsoft Access, BASECRAFT_ACCESS_TESTS=1). The same writes are made in a hidden Access and in BaseCraft;
// ColumnHistory must give the same text byte for byte. The expected dates are Access's own Format(<version time>, "General Date"), asked in the same run, so the
// test follows the regional settings of the machine. The versions' times are the ones Access stamped (read back from the .accdb) copied into bc_history.at.
import { afterAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { localeInfo } from '../../shared/locale-format';
import { f, t } from '../../shared/test-fixtures';
import type { Value } from '../../shared/expr/ast';
import { readFileStructure } from '../import/access-file-structure';
import { importAccess } from '../import/access-import';
import { openAccess } from '../links/access';
import { domainValue } from '../query/domain';
import { registerFunctions, SYSTEM_DDL } from './file-format';
import { createTable, tableDesign } from './schema';
import { insertRow, updateRow } from './write-layer';

const installed = process.platform === 'win32' && process.env.BASECRAFT_ACCESS_TESTS === '1' && spawnSync('reg', ['query', 'HKCR\\DAO.DBEngine.120'], { stdio: 'ignore' }).status === 0;
const tmp = fs.mkdtempSync(join(os.tmpdir(), 'bchist-'));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

const script = join(__dirname, '../../../tests/helpers/access-column-history.ps1');
const run = (...args: string[]) => {
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, ...args], { encoding: 'utf8', windowsHide: true });
  expect(r.status, `${r.stdout}${r.stderr}`).toBe(0);
};
const NB = ' ';
/** The machine's own region and Access's UI language (French here: the header carries U+00A0 before the colon, as measured) */
const region = Intl.DateTimeFormat().resolvedOptions().locale;
const lang = region.toLowerCase().startsWith('fr') ? 'fr' : 'en';
const codes = (s: string) => [...s].map((c) => c.charCodeAt(0).toString(16)).join(' ');

describe.skipIf(!installed)('ColumnHistory against Access (BASECRAFT_ACCESS_TESTS=1)', () => {
  it('the text equals Access byte for byte, the dates are Access\'s General Date', async () => {
    const file = join(tmp, 'h.accdb'), out = join(tmp, 'h.json');
    run('-Mode', 'write', '-Path', file, '-Out', out);
    const access = JSON.parse(fs.readFileSync(out, 'utf8')) as { h1: string; h2: string };

    // the times Access stamped, read back from the file (the importer reads the versions)
    const r = openAccess(file);
    const front = new DatabaseSync(':memory:'); registerFunctions(front); for (const ddl of SYSTEM_DDL) front.exec(ddl);
    const res = await importAccess({ front, r, jet3: false, source: file, tables: [{ remote: 'T', name: 'T' }], linked: [], info: localeInfo(region), tick: async () => {}, stopped: () => false,
      structure: { tables: readFileStructure(r, fs.readFileSync(file)) ?? [], manifest: {} } as never });
    expect(res.ok).toBe(true);
    const seen = front.prepare('SELECT at, v FROM bc_history WHERE tbl = ? AND fld = ? ORDER BY id').all('T', 'Remarks') as { at: string; v: string }[];
    front.close();
    const texts = ['first', 'second', 'line one é€\r\nline two', '', 'second'];
    expect(seen.map((x) => x.v)).toEqual(texts);

    // the expected dates, formatted by Access in the same run
    const timesFile = join(tmp, 'times.json'), fmtFile = join(tmp, 'fmt.json');
    fs.writeFileSync(timesFile, JSON.stringify(seen.map((x) => x.at)));
    run('-Mode', 'format', '-Times', timesFile, '-Out', fmtFile);
    const dates = JSON.parse(fs.readFileSync(fmtFile, 'utf8')) as string[];
    expect(dates).toHaveLength(texts.length);
    const header = lang === 'fr' ? `Version${NB}:` : 'Version:';
    const expected = texts.map((x, i) => `[${header} ${dates[i]} ] ${x}`).join('\r\n');
    expect(codes(access.h1), 'Access itself').toBe(codes(expected));   // the oracle's own expectation holds (the NBSP is U+00A0 in Access's text)
    expect(access.h2).toBe('');

    // BaseCraft: the same writes, then Access's times copied in
    const db = new DatabaseSync(':memory:'); registerFunctions(db); for (const ddl of SYSTEM_DDL) db.exec(ddl);
    try {
      createTable(db, t('T', [f('ID', 'autoNumber'), f('Remarks', 'longText', { appendOnly: true })]));
      const info = localeInfo(region), design = () => tableDesign(db, 'T');
      expect(await insertRow(db, design(), { Remarks: texts[0] }, info)).toMatchObject({ ok: true });
      expect(await insertRow(db, design(), {}, info)).toMatchObject({ ok: true });
      for (const x of texts.slice(1)) expect(await updateRow(db, design(), 1, { Remarks: x }, info)).toMatchObject({ ok: true });
      const ids = (db.prepare('SELECT id FROM bc_history ORDER BY id').all() as { id: number }[]).map((x) => x.id);
      expect(ids).toHaveLength(texts.length);
      ids.forEach((id, i) => db.prepare('UPDATE bc_history SET at = ? WHERE id = ?').run(seen[i]!.at, id));
      const ask = (id: number): Value => domainValue(db, { fn: 'ColumnHistory', expr: 'Remarks', domain: 'T', criteria: `[ID]=${id}`, locale: region, lang });
      const got = ask(1), none = ask(2);
      expect(got && got.t === 'str' ? codes(got.v) : got).toBe(codes(expected));
      expect(got && got.t === 'str' ? got.v : '').toBe(access.h1);
      expect(none && none.t === 'str' ? none.v : none).toBe(access.h2);
    } finally { db.close(); }
  }, 120_000);
});
