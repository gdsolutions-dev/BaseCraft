// A small File › New catalog for the e2e specs (the real one, samples/templates, is built and not committed): copies of HarborRoasters as the bases.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SRC = join(__dirname, '..', '..', 'samples', 'HarborRoasters.basecraft');
export const VERSION = (JSON.parse(readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8')) as { version: string }).version;
const info = (p: string) => { const b = readFileSync(p); return { size: b.length, sha256: createHash('sha256').update(b).digest('hex') }; };

/** tut1 (tutorial, bundled, French « Requêtes avancées »), tpl1 (template, bundled), dl1 (template, download, English only in the cache name). */
export function galleryFixture(): { dir: string; sha: string; size: number } {
  const dir = mkdtempSync(join(tmpdir(), 'basecraft-gallery-'));
  for (const l of ['en', 'fr']) mkdirSync(join(dir, l));
  for (const f of ['en/Advanced queries.basecraft', 'fr/Requêtes avancées.basecraft', 'en/Pantry.basecraft']) copyFileSync(SRC, join(dir, f));
  const file = (rel: string) => ({ path: rel, ...info(SRC) });
  const e = (id: string, series: string, delivery: string, order: number, category: [string, string], title: [string, string], desc: [string, string], tags: [string[], string[]], files: object, icon = 'Table2') =>
    ({ id, series, delivery, order, icon, category: { en: category[0], fr: category[1] }, title: { en: title[0], fr: title[1] }, description: { en: desc[0], fr: desc[1] }, tags: { en: tags[0], fr: tags[1] }, files });
  const cat = [
    e('tut1', 'tutorial', 'bundled', 1, ['Tutorials', 'Tutoriels'], ['Advanced queries', 'Requêtes avancées'], ['Crosstab and union queries', 'Requêtes croisées et union'], [['sql'], ['sql', 'débutant']], { en: file('en/Advanced queries.basecraft'), fr: file('fr/Requêtes avancées.basecraft') }),
    e('tpl1', 'template', 'bundled', 1, ['Home', 'Maison'], ['Pantry', 'Garde-manger'], ['What is in the cupboards', 'Le contenu des placards'], [['food'], ['cuisine']], { en: file('en/Pantry.basecraft') }, 'Home'),
    e('dl1', 'template', 'download', 2, ['Finance', 'Finances'], ['Household budget', 'Budget du foyer'], ['Budget against actual', 'Budget et réel'], [['money'], ['argent']], { en: file('en/Household budget.basecraft'), fr: file('fr/Budget du foyer.basecraft') }, 'Wallet'),
  ];
  writeFileSync(join(dir, 'catalog.json'), JSON.stringify(cat));
  return { dir, ...info(SRC), sha: info(SRC).sha256 };
}

/** Serves HarborRoasters as the release asset of dl1 (`/v<version>/template-dl1-<lang>.basecraft`); `hits` lists what was asked. */
export async function releaseServer(delayMs = 0): Promise<{ url: string; hits: string[]; close(): void }> {
  const hits: string[] = [], body = readFileSync(SRC);
  const srv: Server = createServer((req, res) => {
    hits.push(req.url!);
    if (!/^\/v[\d.]+\/template-dl1-(en|fr)\.basecraft$/.test(req.url!)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-length': body.length });
    res.write(body.subarray(0, 1000));
    setTimeout(() => res.end(body.subarray(1000)), delayMs);
  });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${(srv.address() as AddressInfo).port}`, hits, close: () => { srv.closeAllConnections(); srv.close(); } };
}
