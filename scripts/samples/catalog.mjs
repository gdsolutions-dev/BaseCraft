// catalog.json of the sample bases: { build: { commit, sqlite, node, today, cli }, entries: [...] }. Older files are a bare array of entries.
// A partial run (--only) writes { build: null, partial: true }: such a catalog is never reusable.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { iso, ROOT, today } from './lib.mjs';

export const SAMPLES = path.join(ROOT, 'samples');
export const DIRS = { bundled: path.join(SAMPLES, 'templates'), download: path.join(SAMPLES, 'templates-download') };
export const CATALOG = path.join(DIRS.bundled, 'catalog.json');
const CLI = path.join(ROOT, 'out', 'cli', 'basecraft-cli.mjs');

const git = (...a) => { try { return execFileSync('git', a, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return null; } };
export const sha256 = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
/** What the bytes of a build depend on: the commit (its scripts and sources), the SQLite that writes the files, the build day (SAMPLE_TODAY / DEMO_TODAY can pin another than the commit's) and the CLI bundle that runs the operations. */
export function buildInfo() {
  const commit = git('rev-parse', 'HEAD');
  // a build from uncommitted generator, source or dependency changes is not the build of HEAD: it never matches, so it is never reused
  const dirty = git('status', '--porcelain', '--', 'scripts', 'src', 'package.json', 'package-lock.json');
  return { commit: commit && !dirty ? commit : commit ? `${commit}+dirty` : 'unknown', sqlite: new DatabaseSync(':memory:').prepare('select sqlite_version() v').get().v, node: process.version,
    today: iso(today()), cli: fs.existsSync(CLI) ? sha256(CLI) : null };
}
/** The catalog, or null when the file is absent or not a catalog (half-written, hand-edited). */
export function readCatalog(file = CATALOG) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Array.isArray(raw)) return { build: null, entries: raw };
    return raw && typeof raw === 'object' && Array.isArray(raw.entries) ? { build: raw.build ?? null, entries: raw.entries } : null;
  } catch { return null; }
}
/** Writes the catalog whole or not at all (temp file, then rename). */
export function writeCatalog(obj, file = CATALOG) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(obj, null, 2) + '\n');
  fs.renameSync(`${file}.tmp`, file);
}
/** Pure: why `build` (a catalog's) is not the build `now` would make, or null when it is. reuseOnly: the machine only copies, so the CLI bundle (which may differ between machines) is not compared. */
export function staleReason(build, now, { reuseOnly = false } = {}) {
  if (!build) return 'the catalog is the product of a partial or older run';
  if (now.commit === 'unknown' || now.commit.endsWith('+dirty')) return 'the working tree has uncommitted changes in scripts, src or package files (or is no git checkout)';
  if (build.commit !== now.commit) return `built from commit ${String(build.commit).slice(0, 8)}, this is ${now.commit.slice(0, 8)}`;
  if (build.sqlite !== now.sqlite) return `built with SQLite ${build.sqlite}, this Node has ${now.sqlite}`;
  if (build.today !== now.today) return `built for the day ${build.today}, this build would use ${now.today}`;
  if (!reuseOnly && build.cli && now.cli && build.cli !== now.cli) return 'the CLI bundle (out/cli) changed since the build';
  return null;
}
/** Why samples/templates is not a reusable build of this commit, SQLite and day (every listed file there with its size and SHA-256), or null when it is. */
export function whyStale(opts = {}) {
  const cat = fs.existsSync(CATALOG) ? readCatalog() : null;
  if (!cat) return 'no valid catalog.json';
  const reason = staleReason(cat.build, buildInfo(), opts);
  if (reason) return reason;
  if (!cat.entries.length) return 'the catalog is empty';
  for (const e of cat.entries) for (const f of Object.values(e.files)) {
    const p = path.join(DIRS[e.delivery], f.path);
    if (!fs.existsSync(p) || fs.statSync(p).size !== f.size || sha256(p) !== f.sha256) return `${f.path} is missing or differs from the catalog`;
  }
  return null;
}
export const upToDate = (opts) => whyStale(opts) === null;

// A colon reads as " - " ("School: students" → "School - students"); other characters Windows refuses are dropped, spaces collapsed
export const safe = (s) => s.normalize('NFD').replace(/\p{M}|[^\x20-\x7e]/gu, '').replace(/\s*:\s*/g, ' - ').replace(/[<>"/\\|?*]/g, '').replace(/\s+/g, ' ').trim();
// ASCII names only: the dmg's HFS+ stores them decomposed (NFD) but the app's CodeResources seals them composed (NFC), so Apple's notary finds the main executable's signature invalid
