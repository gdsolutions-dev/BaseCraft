// Release step: gathers the downloadable templates of the build whose catalog ships, under their release asset names.
//   node scripts/template-assets.mjs <out-dir>      (after `npm run templates`, from the same commit as the installers)
// Writes <out-dir>/template-<id>-<lang>.basecraft for every catalog entry with delivery "download", checks each against the catalog's
// size and SHA-256 (the app refuses a file that differs), and prints the `gh release upload vX.Y.Z <out-dir>/template-*.basecraft` command.
// The app downloads https://github.com/gdsolutions-dev/BaseCraft/releases/download/v<version>/template-<id>-<lang>.basecraft.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = process.argv[2];
if (!out) { console.error('usage: node scripts/template-assets.mjs <out-dir>'); process.exit(2); }
const root = resolve(import.meta.dirname, '..', 'samples');
const raw = JSON.parse(readFileSync(join(root, 'templates', 'catalog.json'), 'utf8'));
const catalog = Array.isArray(raw) ? raw : raw.entries;   // { build: { commit, sqlite }, entries } since the build-once catalog
mkdirSync(out, { recursive: true });
let n = 0;
for (const e of catalog.filter((x) => x.delivery === 'download')) {
  for (const [lang, f] of Object.entries(e.files)) {
    const src = join(root, 'templates-download', f.path), bytes = readFileSync(src);
    if (bytes.length !== f.size || createHash('sha256').update(bytes).digest('hex') !== f.sha256) { console.error(`${src} does not match the catalog: rebuild with npm run templates`); process.exit(1); }
    copyFileSync(src, join(out, `template-${e.id}-${lang}.basecraft`)); n++;
  }
}
console.log(`${n} files in ${out}`);
console.log(`gh release upload v<version> "${out}"/template-*.basecraft -R gdsolutions-dev/BaseCraft`);
