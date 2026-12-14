// node --test scripts/samples/catalog.test.mjs   (or vitest run scripts/samples/catalog.test.mjs)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { CATALOG, readCatalog, safe, staleReason, writeCatalog } from './catalog.mjs';

const now = { commit: 'a'.repeat(40), sqlite: '3.50.0', node: 'v24', today: '2026-12-12', cli: 'x' };
test('a matching build is reusable', () => assert.equal(staleReason({ ...now }, now), null));
test('no build, a dirty or unknown tree are stale', () => {
  assert.ok(staleReason(null, now));
  assert.ok(staleReason({ ...now }, { ...now, commit: `${now.commit}+dirty` }));
  assert.ok(staleReason({ ...now }, { ...now, commit: 'unknown' }));
});
test('commit, SQLite and day each make it stale; node alone does not', () => {
  assert.match(staleReason({ ...now, commit: 'b'.repeat(40) }, now), /commit/);
  assert.match(staleReason({ ...now, sqlite: '3.49' }, now), /SQLite/);
  assert.match(staleReason({ ...now, today: '2026-12-11' }, now), /day/);
  assert.equal(staleReason({ ...now, node: 'v22' }, now), null);
});
test('the CLI bundle is compared except when reusing', () => {
  assert.match(staleReason({ ...now, cli: 'y' }, now), /CLI/);
  assert.equal(staleReason({ ...now, cli: 'y' }, now, { reuseOnly: true }), null);
});
test('a broken or half-written catalog reads as null, a good one round-trips atomically', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cat-')), 'catalog.json');
  assert.equal(readCatalog(f), null);
  fs.writeFileSync(f, '{"build": {"commit"');
  assert.equal(readCatalog(f), null);
  writeCatalog({ build: now, entries: [] }, f);
  assert.deepEqual(readCatalog(f), { build: now, entries: [] });
  assert.equal(fs.existsSync(`${f}.tmp`), false);
  fs.writeFileSync(f, '[]');
  assert.deepEqual(readCatalog(f), { build: null, entries: [] });
});
test('bundled and downloadable file names are ASCII (the dmg\'s HFS+ would decompose accents under the app\'s signature)', () => {
  assert.equal(safe('Requêtes Sélection : États œuvre'), 'Requetes Selection - Etats uvre');
  assert.match(safe('Données externes et partage'), /^[\x20-\x7e]+$/);
  const cat = fs.existsSync(CATALOG) ? readCatalog() : null;   // a built catalog, when there is one
  for (const e of cat?.entries ?? []) for (const f of Object.values(e.files)) assert.match(f.path, /^[\x20-\x7e]+$/, f.path);
});
