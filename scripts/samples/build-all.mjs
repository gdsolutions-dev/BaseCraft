// Builds every sample base in English and French, the Summit Cycles demo, and the catalog:  node scripts/samples/build-all.mjs [--only t01,summit-cycles] [--no-check] [--require-python] [--reuse-only]
//   tutorials + Summit Cycles  -> samples/templates/{en,fr}/        (shipped in the installer)
//   templates (series M)       -> samples/templates-download/{en,fr}/  (published with the release, downloaded on demand)
//   samples/templates/catalog.json lists both (entry.delivery: "bundled" | "download"; file paths are relative to the folder of the delivery)
// Build once: when samples/templates/catalog.json is the build of this commit and SQLite (and every file matches its size and SHA-256), nothing is rebuilt; --force rebuilds.
// The files of a release come from ONE build (their bytes depend on the commit date and the SQLite version): see docs/superpowers/specs/2026-12-12-sample-bases-proposal.md, section 5.
//   --reuse-only: never builds. Exits 0 when the build is up to date, 1 (with the reason) when it is not; for the machines that only receive the copied files (npm run templates:reuse, used by dist:linux and dist:mac).
//   A partial run (--only) leaves a catalog that is never reusable; the catalog is written only after the acceptance check passed, and is removed when it fails.
// Needs the CLI (npm run build:cli; --build-cli does it first, only when a build is needed). SAMPLE_TODAY=YYYY-MM-DD pins the build day (default: the committer date of HEAD, so a commit always builds the same bytes).
// The acceptance check parses the Python modules when a Python is found (BASECRAFT_PYTHON, python3, python); --require-python makes its absence an error.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { build, CATEGORIES, isCategory, iso, normalizeFile, ROOT, today } from './lib.mjs';
import { catalogFiles, check } from './check.mjs';
import { buildInfo, CATALOG, DIRS, whyStale, writeCatalog } from './catalog.mjs';

const args = process.argv.slice(2);
const fail = (m) => { console.error(m); process.exit(1); };
const onlyValue = args.includes('--only') ? args[args.indexOf('--only') + 1] : undefined;
if (args.includes('--only') && (!onlyValue || onlyValue.startsWith('--'))) fail('--only needs a comma-separated list of base ids');
const only = onlyValue ? onlyValue.split(',') : null;
const t0 = Date.now();
if (args.includes('--reuse-only')) {
  const why = whyStale({ reuseOnly: true });
  if (why) fail(`The sample templates cannot be reused: ${why}. Build them once on the Windows PC (npm run templates) at this commit, then copy samples/templates and samples/templates-download here.`);
  console.log('Templates are up to date; reused as they are.'); process.exit(0);
}
if (!only && !args.includes('--force') && !whyStale()) { console.log(`Templates are up to date (build of ${buildInfo().commit.slice(0, 8)}, SQLite ${buildInfo().sqlite}); nothing rebuilt in ${Date.now() - t0} ms. --force rebuilds.`); process.exit(0); }
if (args.includes('--build-cli')) execFileSync('npm', ['run', 'build:cli'], { cwd: ROOT, stdio: 'inherit', shell: true });
const LANGS = ['en', 'fr'];
// A colon reads as " - " ("School: students" → "School - students"); other characters Windows refuses are dropped, spaces collapsed
const safe = (s) => s.replace(/\s*:\s*/g, ' - ').replace(/[<>"/\\|?*]/g, '').replace(/\s+/g, ' ').trim();
const dirs = DIRS, catalogPath = CATALOG;
const entry = (rel, abs) => { const b = fs.readFileSync(abs); return { path: rel.split(path.sep).join('/'), size: b.length, sha256: createHash('sha256').update(b).digest('hex') }; };

const baseDir = path.join(import.meta.dirname, 'bases');
const modules = [];
for (const f of fs.readdirSync(baseDir).filter((x) => x.endsWith('.mjs')).sort()) modules.push(await import(pathToFileURL(path.join(baseDir, f)).href));

if (only) { const unknown = only.filter((id) => id !== 'summit-cycles' && !modules.some((m) => m.meta.id === id)); if (unknown.length) fail(`--only: unknown base id ${unknown.join(', ')} (known: ${[...modules.map((m) => m.meta.id), 'summit-cycles']})`); }

const built = [], allowEmpty = {};
for (const m of modules) {
  const { meta } = m;
  if (only && !only.includes(meta.id)) continue;
  if (meta.series !== 'tutorial' && !isCategory(meta.category)) console.warn(`warning: ${meta.id}: category ${JSON.stringify(meta.category)} is not one of the seven CATEGORIES of lib.mjs`);
  const delivery = meta.series === 'tutorial' ? 'bundled' : 'download';
  const files = {};
  for (const lang of LANGS) {
    const r = m.build(lang);
    const rel = path.join(lang, `${safe(meta.title[lang])}.basecraft`);
    const out = path.join(dirs[delivery], rel);
    build({ out, ops: r.ops, bulk: r.bulk, directQueries: r.directQueries, startup: r.startup, nav: r.nav, relationsLayout: r.relationsLayout, attachments: r.attachments });
    if (r.allowEmpty?.length) allowEmpty[path.resolve(out)] = r.allowEmpty;
    files[lang] = entry(rel, out);
    console.log(`${meta.id} ${lang}: ${rel} (${(files[lang].size / 1024).toFixed(0)} KB)`);
  }
  built.push({ id: meta.id, category: meta.category, icon: meta.icon, series: meta.series, order: meta.order, delivery, title: meta.title, description: meta.description, tags: meta.tags, files });
}

// Summit Cycles: the existing generator, English only (the gallery falls back to English)
if (!only || only.includes('summit-cycles')) {
  const rel = path.join('en', 'SummitCycles.basecraft'), out = path.join(dirs.bundled, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'demo-base.mjs'), out], { stdio: 'inherit', cwd: ROOT, env: { ...process.env, DEMO_TODAY: iso(today()) } });
  const db = new DatabaseSync(out); normalizeFile(db, out); db.close();
  built.push({ id: 'summit-cycles', category: CATEGORIES.business, icon: 'Bike', series: 'template', order: 0, delivery: 'bundled',
    title: { en: 'Summit Cycles', fr: 'Summit Cycles' }, description: { en: 'A complete bike maker: sales, production, purchasing and staff, with 28 tables and a large amount of data. The big demonstration base (in English only).',
      fr: 'Un fabricant de vélos complet : ventes, production, achats et personnel, avec 28 tables et beaucoup de données. La grande base de démonstration (en anglais seulement).' },
    tags: { en: ['demo', 'sales', 'production', 'purchasing', 'HR', 'large'], fr: ['démo', 'ventes', 'production', 'achats', 'RH', 'volumineux'] }, files: { en: entry(rel, out) } });
}

// Catalog: written whole, after the acceptance check. A partial run (--only) writes a catalog that is never reusable.
const catalog = built.sort((a, b) => (a.series === b.series ? a.order - b.order : a.series === 'tutorial' ? -1 : 1));
const fresh = { build: only ? null : buildInfo(), ...(only ? { partial: true } : {}), entries: catalog };
fs.rmSync(catalogPath, { force: true });   // a failing run leaves no catalog that the next run could trust
if (!args.includes('--no-check')) {
  const code = check(catalogFiles(only, { entries: catalog }), args.filter((a) => a === '--require-python'), allowEmpty);
  if (code) { console.error('Acceptance check FAILED'); process.exit(code); }
  console.log('Acceptance check passed');
}
writeCatalog(fresh, catalogPath);
console.log(`catalog: ${catalog.length} entries${only ? ' (partial run: not reusable, run npm run templates to build them all)' : ''}`);
