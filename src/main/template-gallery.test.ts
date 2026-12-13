import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { downloadVerified, giveNewIdentity, insidePath, pruneCache, readCatalog, resolveGallery, templateAsset, templateUrl, toGalleryTemplate } from './template-gallery';

const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');
const tmp = () => mkdtempSync(join(tmpdir(), 'bc-gallery-'));
const file = (path: string, body: string) => ({ path, size: Buffer.byteLength(body), sha256: sha(body) });

function fixture() {
  const dir = tmp();
  for (const l of ['en', 'fr']) mkdirSync(join(dir, l));
  writeFileSync(join(dir, 'en', 'Tables.basecraft'), 'tables-en'); writeFileSync(join(dir, 'fr', 'Tables FR.basecraft'), 'tables-fr');
  writeFileSync(join(dir, 'en', 'Summit.basecraft'), 'summit');
  const entry = (id: string, over: object) => ({ id, series: 'tutorial', delivery: 'bundled', order: 1, icon: 'Table2', category: { en: 'Tutorials', fr: 'Tutoriels' }, title: { en: id }, description: { en: 'd' }, tags: { en: ['x'] }, ...over });
  const cat = [
    entry('t01', { title: { en: 'Tables', fr: 'Tables FR' }, files: { en: file('en/Tables.basecraft', 'tables-en'), fr: file('fr/Tables FR.basecraft', 'tables-fr') } }),
    entry('summit', { series: 'template', title: { en: 'Summit' }, files: { en: file('en/Summit.basecraft', 'summit') } }),
    entry('gone', { files: { en: file('en/Missing.basecraft', 'zz') } }),
    entry('evil', { files: { en: file('../outside.basecraft', 'zz') } }),
    entry('abs', { files: { en: file('C:\\Windows\\x.basecraft', 'zz') } }),
    entry('bad id!', { files: { en: file('en/Summit.basecraft', 'summit') } }),
    entry('m01', { series: 'template', delivery: 'download', title: { en: 'Budget', fr: 'Budget FR' }, files: { en: file('en/Budget.basecraft', 'budget-en'), fr: file('fr/Budget FR.basecraft', 'budget-fr') } }),
  ];
  writeFileSync(join(dir, 'catalog.json'), JSON.stringify(cat));
  return dir;
}

describe('catalog', () => {
  it('keeps valid entries, drops a path that escapes, an absolute path and a bad id; a missing bundled file hides the entry', async () => {
    const dir = fixture(), cache = tmp();
    expect(readCatalog(dir).map((e) => e.id)).toEqual(['t01', 'summit', 'gone', 'm01']);
    expect((await resolveGallery(dir, cache, 'en')).map((r) => r.entry.id)).toEqual(['t01', 'summit', 'm01']);
  });
  it('French interface gives the French file, any other language the English one; an entry without French falls back to English', async () => {
    const dir = fixture(), cache = tmp();
    const by = async (ui: string) => Object.fromEntries((await resolveGallery(dir, cache, ui)).map((r) => [r.entry.id, r.lang]));
    expect(await by('fr')).toEqual({ t01: 'fr', summit: 'en', m01: 'fr' });
    for (const ui of ['en', 'de', 'ja', 'xx']) expect(await by(ui)).toEqual({ t01: 'en', summit: 'en', m01: 'en' });
    const fr = (await resolveGallery(dir, cache, 'fr')).map((r) => toGalleryTemplate(r, 'fr'));
    expect(fr.map((t) => t.title)).toEqual(['Tables FR', 'Summit', 'Budget FR']);
    expect(fr.map((t) => t.category)).toEqual(['Tutoriels', 'Tutoriels', 'Tutoriels']);
  });
  it('a download entry is cached only when the file in the cache matches the catalog (named like the release asset); a changed file is hashed again', async () => {
    const dir = fixture(), cache = tmp();
    const m01 = async () => (await resolveGallery(dir, cache, 'en')).find((x) => x.entry.id === 'm01')!;
    expect((await m01()).cached).toBe(false);
    mkdirSync(join(cache, 'en')); const f = join(cache, 'en', templateAsset('m01', 'en'));
    expect((await m01()).path).toBe(f);
    writeFileSync(f, 'budget-en');
    expect((await m01()).cached).toBe(true);
    expect((await m01()).cached).toBe(true);   // verified this session
    writeFileSync(f, 'budget-EN'); utimesSync(f, new Date(2020, 1, 1), new Date(2020, 1, 1));   // same size, other content
    expect((await m01()).cached).toBe(false);
    writeFileSync(f, 'budget');   // wrong size
    expect((await m01()).cached).toBe(false);
  });
  it('a missing or broken catalog gives nothing; insidePath refuses escapes', () => {
    expect(readCatalog(tmp())).toEqual([]);
    const d = tmp(); writeFileSync(join(d, 'catalog.json'), '{not json'); expect(readCatalog(d)).toEqual([]);
    // the build-once catalog: { build, entries } holds the same entries as the bare array
    const e = { id: 't01', series: 'tutorial', delivery: 'bundled', title: { en: 'A' }, files: { en: { path: 'en/a.basecraft', size: 5, sha256: 'a'.repeat(64) } } };
    const o = tmp(); writeFileSync(join(o, 'catalog.json'), JSON.stringify({ build: { commit: 'abc', sqlite: '3.50.0' }, entries: [e] })); expect(readCatalog(o).map((x) => x.id)).toEqual(['t01']);
    expect(insidePath('/base', 'en/a.basecraft')).not.toBeNull();
    for (const p of ['../a.basecraft', 'en/../../a.basecraft', '/etc/a.basecraft', 'C:\\a.basecraft', 'en/a.txt', '']) expect(insidePath('/base', p), p).toBeNull();
  });
  it('asset name and URL come from the catalog id and the version', () => {
    expect(templateAsset('m01', 'fr')).toBe('template-m01-fr.basecraft');
    expect(templateUrl('https://github.com/o/r/releases/download/', '0.9.5', 'm01', 'en')).toBe('https://github.com/o/r/releases/download/v0.9.5/template-m01-en.basecraft');
  });
  it('prunes the cache folders of other versions', () => {
    const root = tmp(); for (const v of ['0.9.3', '0.9.4', '0.9.5']) mkdirSync(join(root, v));
    pruneCache(root, '0.9.5'); expect(readdirSync(root)).toEqual(['0.9.5']);
    mkdirSync(join(root, '0.9.5', 'en')); writeFileSync(join(root, '0.9.5', 'en', 'a.basecraft'), 'x'); writeFileSync(join(root, '0.9.5', 'en', 'a.basecraft.part-12'), 'x');
    pruneCache(root, '0.9.5'); expect(readdirSync(join(root, '0.9.5', 'en'))).toEqual(['a.basecraft']);
  });
  it('a copy that cannot be given a new identity is deleted with its sidecars, and the error is rethrown', () => {
    const d = tmp(), p = join(d, 'x.basecraft');
    for (const s of ['', '-journal', '-wal', '-shm']) writeFileSync(p + s, 'x');
    const boom = (() => { throw new Error('bc:boom'); }) as never;
    expect(() => giveNewIdentity(p, '0.0.0', () => 'u', boom)).toThrow('bc:boom');
    expect(readdirSync(d)).toEqual([]);
  });
});

describe('downloadVerified', () => {
  const body = 'the template body';
  let srv: Server, base: string;
  const hits: string[] = [];
  beforeAll(async () => {
    srv = createServer((req, res) => {
      hits.push(req.url!);
      if (req.url === '/ok') { res.end(body); return; }
      if (req.url === '/redirect') { res.writeHead(302, { location: '/ok' }).end(); return; }
      if (req.url === '/evil') { res.writeHead(302, { location: 'http://evil.example.test/x' }).end(); return; }
      if (req.url === '/big') { res.end(body + body); return; }
      if (req.url === '/short') { res.end(body.slice(1)); return; }
      if (req.url === '/hang') { res.writeHead(200, { 'content-length': body.length }); res.write(body.slice(0, 3)); return; }
      if (req.url === '/other') { res.end('the template BODY'); return; }
      res.writeHead(404).end();
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  });
  afterAll(() => { srv.close(); });
  const run = (path: string, over: object = {}) => {
    const dest = join(tmp(), 'en', 'x.basecraft');
    const progress: number[] = [];
    return { dest, progress, p: downloadVerified({ url: base + path, file: file('en/x.basecraft', body), dest, allowed: (u) => u.host === new URL(base).host, onProgress: (r) => progress.push(r), ...over }) };
  };
  it('writes the verified file, follows a redirect on an allowed host, reports progress', async () => {
    const a = run('/redirect'); await a.p;
    expect(readFileSync(a.dest, 'utf8')).toBe(body); expect(a.progress.at(-1)).toBe(body.length);
    expect(readdirSync(join(a.dest, '..'))).toEqual(['x.basecraft']);   // no temp file left
  });
  it('refuses a redirect to a host that is not allowed', async () => {
    const a = run('/evil'); await expect(a.p).rejects.toThrow('bc:templateCorrupt'); expect(existsSync(a.dest)).toBe(false);
  });
  it('the default allow-list is https on GitHub hosts only', async () => {
    const dest = join(tmp(), 'x.basecraft');
    const f = (async () => new Response(null, { status: 302, headers: { location: 'https://evil.example.test/a' } })) as unknown as typeof fetch;
    await expect(downloadVerified({ url: 'https://github.com/o/r/releases/download/v1/a', file: file('x.basecraft', body), dest, fetchFn: f })).rejects.toThrow('bc:templateCorrupt');
    await expect(downloadVerified({ url: 'http://github.com/a', file: file('x.basecraft', body), dest, fetchFn: f })).rejects.toThrow('bc:templateCorrupt');
    const ok = (async (u: URL) => u.hostname === 'github.com' ? new Response(null, { status: 302, headers: { location: 'https://release-assets.githubusercontent.com/z' } }) : new Response(body)) as unknown as typeof fetch;
    await downloadVerified({ url: 'https://github.com/o/r/releases/download/v1/a', file: file('x.basecraft', body), dest, fetchFn: ok });
    expect(readFileSync(dest, 'utf8')).toBe(body);
  });
  it('refuses more bytes than the catalog size, fewer bytes, and another hash', async () => {
    for (const path of ['/big', '/short', '/other']) { const a = run(path); await expect(a.p, path).rejects.toThrow('bc:templateCorrupt'); expect(existsSync(a.dest)).toBe(false); }
  });
  it('404 is notFound, an unreachable server is offline, an abort is cancelled', async () => {
    await expect(run('/nothing').p).rejects.toThrow('bc:templateNotFound');
    await expect(run('/ok', { url: 'http://127.0.0.1:1/ok', allowed: () => true }).p).rejects.toThrow('bc:templateOffline');
    const ctl = new AbortController(); ctl.abort();
    await expect(run('/ok', { signal: ctl.signal }).p).rejects.toThrow('bc:templateCancelled');
  });
  it('a server that stops sending ends as offline after the idle time, and leaves no part file', async () => {
    const a = run('/hang', { idleMs: 150 });
    await expect(a.p).rejects.toThrow('bc:templateOffline');
    expect(readdirSync(join(a.dest, '..'))).toEqual([]);
    await expect(run('/hang', { overallMs: 150 }).p).rejects.toThrow('bc:templateOffline');
  });
});
