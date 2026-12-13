// Acceptance check of the sample bases: node scripts/samples/check.mjs [FILE.basecraft ...]  (no argument: every file of samples/templates/catalog.json)
// What it verifies is in check-run.ts. Exits 1 on any failure.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';
import { CATALOG, readCatalog, SAMPLES } from './catalog.mjs';
/** Absolute paths of the files of the catalog (bundled ones under samples/templates, downloadable ones under samples/templates-download), missing or not. */
export function catalogFiles(only, cat = fs.existsSync(CATALOG) ? readCatalog() : null) {
  if (!cat) return [];
  return cat.entries.filter((e) => !only || only.includes(e.id)).flatMap((e) =>
    Object.values(e.files).map((f) => path.join(SAMPLES, e.delivery === 'download' ? 'templates-download' : 'templates', f.path)));
}
/** 0 when every file passes. Nothing to check, or a file that does not exist, is a failure too. flags: ['--require-python'] makes a missing Python an error.
 *  allowEmpty: { file path: [query names] } queries that may return no row (the generators' `allowEmpty`). */
export function check(files, flags = [], allowEmpty = {}) {
  if (!files.length) { console.error('Nothing to check: the list of files is empty'); return 1; }
  const missing = files.filter((f) => !fs.existsSync(f));
  if (missing.length) { for (const f of missing) console.error(`FAIL ${f} | file | does not exist`); return 1; }
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'run-ts.mjs'), path.join(ROOT, 'scripts', 'samples', 'check-run.ts'), ...files, ...flags], { stdio: 'inherit', cwd: ROOT, env: { ...process.env, SAMPLE_ALLOW_EMPTY: JSON.stringify(allowEmpty) } });
  return r.status ?? 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const flags = process.argv.slice(2).filter((a) => a === '--require-python');
  const files = process.argv.slice(2).filter((a) => !flags.includes(a));
  process.exit(check(files.length ? files : catalogFiles(), flags));
}
