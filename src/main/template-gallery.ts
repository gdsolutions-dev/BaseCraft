// File › New gallery: reads catalog.json (the tutorials and templates), and downloads on demand the templates the installer does not carry.
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { open, stat } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { openBaseFile } from './db/file-format';
import { shiftSampleDates } from './sample-shift';
import type { GalleryTemplate } from '../shared/api';

export interface CatalogFile { path: string; size: number; sha256: string }
export interface CatalogEntry {
  id: string; series: 'tutorial' | 'template'; delivery: 'bundled' | 'download'; order: number; icon: string;
  category: Record<string, string>; title: Record<string, string>; description: Record<string, string>; tags: Record<string, string[]>;
  files: Record<string, CatalogFile>;
}

export const RELEASES_URL = 'https://github.com/gdsolutions-dev/BaseCraft/releases/download';
const GITHUB_HOSTS = new Set(['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com']);
const MAX_FILE = 200 * 1024 * 1024;
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const LANG = /^[a-z]{2,3}$/;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const strMap = (v: unknown): Record<string, string> => isObj(v) ? Object.fromEntries(Object.entries(v).filter(([k, s]) => LANG.test(k) && typeof s === 'string')) as Record<string, string> : {};
const tagMap = (v: unknown): Record<string, string[]> => isObj(v) ? Object.fromEntries(Object.entries(v).filter(([k, a]) => LANG.test(k) && Array.isArray(a)).map(([k, a]) => [k, (a as unknown[]).filter((s): s is string => typeof s === 'string')])) : {};
/** A relative path that stays inside its folder: never absolute, never `..`, a .basecraft file. */
export const insidePath = (dir: string, rel: string): string | null => {
  if (typeof rel !== 'string' || !rel.toLowerCase().endsWith('.basecraft') || isAbsolute(rel) || /^[a-z]:/i.test(rel)) return null;
  const p = resolve(dir, rel), r = relative(resolve(dir), p);
  return r && !r.startsWith('..') && !isAbsolute(r) ? p : null;
};

/** The valid entries of catalog.json (an invalid one is dropped, a missing or unreadable file gives none). */
export function readCatalog(dir: string): CatalogEntry[] {
  let raw: unknown;
  try { raw = JSON.parse(readFileSync(join(dir, 'catalog.json'), 'utf8')); } catch { return []; }
  const list = Array.isArray(raw) ? raw : isObj(raw) && Array.isArray(raw.entries) ? raw.entries : null;   // { build, entries } or a bare array
  if (!list) return [];
  const out: CatalogEntry[] = [];
  for (const e of list as unknown[]) {
    if (!isObj(e) || typeof e.id !== 'string' || !ID.test(e.id) || out.some((o) => o.id === e.id)) continue;
    if (e.series !== 'tutorial' && e.series !== 'template') continue;
    if (e.delivery !== 'bundled' && e.delivery !== 'download') continue;
    const title = strMap(e.title), files: Record<string, CatalogFile> = {};
    if (!title.en || !isObj(e.files)) continue;
    for (const [l, f] of Object.entries(e.files)) {
      if (!LANG.test(l) || !isObj(f) || typeof f.path !== 'string' || !insidePath('/x', f.path)) continue;
      if (!Number.isInteger(f.size) || (f.size as number) <= 0 || (f.size as number) > MAX_FILE || typeof f.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(f.sha256)) continue;
      files[l] = { path: f.path, size: f.size as number, sha256: f.sha256 };
    }
    if (!files.en) continue;
    out.push({ id: e.id, series: e.series, delivery: e.delivery, order: typeof e.order === 'number' ? e.order : 0, icon: typeof e.icon === 'string' ? e.icon : '',
      category: strMap(e.category), title, description: strMap(e.description), tags: tagMap(e.tags), files });
  }
  return out;
}

/** French for a French interface, English for every other language (and for an entry with no file in French). */
export const galleryLang = (ui: string): string => ui === 'fr' ? 'fr' : 'en';
const pick = <T>(m: Record<string, T>, lang: string): T | undefined => m[lang] ?? m.en;
export const templateAsset = (id: string, lang: string): string => `template-${id}-${lang}.basecraft`;
export const templateUrl = (base: string, version: string, id: string, lang: string): string => `${base.replace(/\/+$/, '')}/v${version}/${templateAsset(id, lang)}`;

export interface Resolved { entry: CatalogEntry; lang: string; file: CatalogFile; path: string; cached: boolean }

/** SHA-256 of a file, streamed (never read whole on the main process). */
export async function sha256File(p: string): Promise<string> {
  const h = createHash('sha256');
  for await (const c of createReadStream(p)) h.update(c as Buffer);
  return h.digest('hex');
}
/** Files verified in this session, by path + size + mtime: a file that changes is hashed again. */
const verified = new Set<string>();
/** True when the file has the catalog's size and SHA-256. */
export async function fileMatches(path: string, file: CatalogFile): Promise<boolean> {
  try {
    const st = await stat(path);
    if (st.size !== file.size) return false;
    const key = `${path}|${st.size}|${st.mtimeMs}`;
    if (verified.has(key)) return true;
    if (await sha256File(path) !== file.sha256) return false;
    verified.add(key);
    return true;
  } catch { return false; }
}

/** The gallery's entries for a language: the file each would open. For a download entry, `cached` means a file in the cache that matches the catalog's size and hash. */
export async function resolveGallery(dir: string, cacheDir: string, ui: string): Promise<Resolved[]> {
  const out: Resolved[] = [];
  for (const entry of readCatalog(dir)) {
    const lang = entry.files[galleryLang(ui)] ? galleryLang(ui) : 'en', file = entry.files[lang]!;
    if (entry.delivery === 'bundled') {
      const path = insidePath(dir, file.path);
      if (path && existsSync(path)) out.push({ entry, lang, file, path, cached: true });
    } else {
      const path = join(cacheDir, lang, templateAsset(entry.id, lang));
      out.push({ entry, lang, file, path, cached: await fileMatches(path, file) });
    }
  }
  return out;
}

export function toGalleryTemplate(r: Resolved, ui: string): GalleryTemplate {
  const l = galleryLang(ui), e = r.entry;
  return { id: e.id, series: e.series, order: e.order, icon: e.icon, category: pick(e.category, l) ?? '', title: pick(e.title, l)!, description: pick(e.description, l) ?? '',
    tags: pick(e.tags, l) ?? [], download: !r.cached, size: r.file.size };
}

/** Old cache folders (one per version) are removed; in the current one, the leftovers of an interrupted download (*.part-*) too. */
export function pruneCache(root: string, version: string): void {
  try {
    for (const d of readdirSync(root)) if (d !== version) rmSync(join(root, d), { recursive: true, force: true });
    const cur = join(root, version);
    for (const l of readdirSync(cur)) for (const f of readdirSync(join(cur, l))) if (/\.part-/.test(f)) rmSync(join(cur, l, f), { force: true });
  } catch { /* none */ }
}

/** The new base's own identity: every copy of a template carries the same db_uuid. A copy that cannot be given one is deleted (with its sidecars). */
export function giveNewIdentity(path: string, version: string, newId: () => string, openFn: typeof openBaseFile = openBaseFile): void {
  try {
    const fresh = openFn(path, 'write', version);
    try { fresh.db.prepare(`INSERT INTO bc_meta (key, value) VALUES ('db_uuid', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(newId());
      shiftSampleDates(fresh.db);   // the dates of the sample follow today
    } finally { fresh.db.close(); }
  } catch (e) {
    for (const x of ['', '-journal', '-wal', '-shm']) rmSync(path + x, { force: true });
    throw e;
  }
}

export class TemplateError extends Error { constructor(code: 'offline' | 'notFound' | 'corrupt' | 'cancelled') { super(`bc:template${code[0]!.toUpperCase()}${code.slice(1)}`); } }

export interface DownloadOptions {
  url: string; file: CatalogFile; dest: string; signal?: AbortSignal;
  /** Hosts a redirect may lead to; the default is GitHub's release hosts over https. */
  allowed?: (u: URL) => boolean; fetchFn?: typeof fetch; onProgress?: (received: number, total: number) => void;
  /** No byte for this long (default 120 s) or more than this long overall (default 10 min): the download ends as offline and frees the slot. */
  idleMs?: number; overallMs?: number;
}

/** Downloads `url` to `dest` (streamed to a .part file, renamed once verified): redirects only to allowed hosts, never more than the catalog's size, size and SHA-256 checked. */
export async function downloadVerified(o: DownloadOptions): Promise<void> {
  const allowed = o.allowed ?? ((u: URL) => u.protocol === 'https:' && GITHUB_HOSTS.has(u.hostname));
  const doFetch = o.fetchFn ?? fetch;
  const idle = new AbortController(), idleMs = o.idleMs ?? 120_000;
  let timer: NodeJS.Timeout | undefined;
  const poke = () => { clearTimeout(timer); timer = setTimeout(() => idle.abort(), idleMs); };
  const signal = AbortSignal.any([...(o.signal ? [o.signal] : []), idle.signal, AbortSignal.timeout(o.overallMs ?? 600_000)]);
  mkdirSync(dirname(o.dest), { recursive: true });
  const tmp = `${o.dest}.part-${process.pid}`;
  let fh: Awaited<ReturnType<typeof open>> | undefined;
  try {
    poke();
    let url = new URL(o.url), res: Response | undefined;
    for (let hop = 0; hop < 6; hop++) {
      if (!allowed(url)) throw new TemplateError('corrupt');
      res = await doFetch(url, { redirect: 'manual', signal });
      const loc = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && loc) { await res.body?.cancel(); url = new URL(loc, url); res = undefined; continue; }
      break;
    }
    if (!res) throw new TemplateError('corrupt');
    if (res.status === 404) throw new TemplateError('notFound');
    if (!res.ok || !res.body) throw new TemplateError('offline');
    const declared = Number(res.headers.get('content-length'));
    if (declared > o.file.size) throw new TemplateError('corrupt');
    const hash = createHash('sha256');
    let received = 0;
    fh = await open(tmp, 'w');
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      poke();
      received += value.length;
      if (received > o.file.size) { await reader.cancel(); throw new TemplateError('corrupt'); }
      hash.update(value); await fh.write(value);
      o.onProgress?.(received, o.file.size);
    }
    await fh.close(); fh = undefined;
    if (received !== o.file.size || hash.digest('hex') !== o.file.sha256) throw new TemplateError('corrupt');
    renameSync(tmp, o.dest);
  } catch (e) {
    await fh?.close().catch(() => {});
    rmSync(tmp, { force: true });
    if (e instanceof TemplateError) throw e;
    if (o.signal?.aborted) throw new TemplateError('cancelled');
    throw new TemplateError('offline');
  } finally { clearTimeout(timer); }
}
