import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { galleryFixture, releaseServer, VERSION } from './gallery-fixture';
import { launchApp } from './helpers';

const userData = (locale: string) => { const d = mkdtempSync(join(tmpdir(), 'basecraft-ud-')); writeFileSync(join(d, 'settings.json'), JSON.stringify({ locale })); return d; };
const out = () => join(mkdtempSync(join(tmpdir(), 'basecraft-tpl-')), 'Copie.basecraft');

test('File › New: blank tile, tutorials group first, chips filter, search finds a tutorial by an accent-free French query', async () => {
  const g = galleryFixture();
  const { app, page } = await launchApp({ userDataDir: userData('fr'), env: { BASECRAFT_TEMPLATES_DIR: g.dir } });
  try {
    await page.getByTestId('bs-new').click();
    await expect(page.getByTestId('new-page')).toBeVisible();
    await expect(page.getByTestId('bs-new-blank')).toBeVisible();
    await expect(page.getByTestId('bs-group-tutorials')).toHaveText('Tutoriels');
    const order = await page.locator('button[data-testid^="bs-template-"]').evaluateAll((l) => l.map((x) => x.getAttribute('data-testid')));
    expect(order).toEqual(['bs-template-tut1', 'bs-template-tpl1', 'bs-template-dl1']);
    await expect(page.getByTestId('bs-template-tut1')).toContainText('Requêtes avancées');
    await expect(page.getByTestId('bs-download-dl1')).toBeVisible();   // not on this computer yet
    await expect(page.getByTestId('bs-download-tpl1')).toHaveCount(0);
    await page.getByTestId('bs-chip-Finances').click();
    await expect(page.locator('button[data-testid^="bs-template-"]')).toHaveCount(1);
    await expect(page.getByTestId('bs-template-dl1')).toBeVisible();
    await page.getByTestId('bs-chip-all').click();
    await expect(page.locator('button[data-testid^="bs-template-"]')).toHaveCount(3);
    await page.getByTestId('bs-template-search').fill('REQUETES');
    await expect(page.locator('button[data-testid^="bs-template-"]')).toHaveCount(1);
    await expect(page.getByTestId('bs-template-tut1')).toBeVisible();
    await page.getByTestId('bs-template-search').fill('zzzz');
    await expect(page.getByTestId('bs-gallery-empty')).toBeVisible();
  } finally { await app.close(); }
});

test('opening a tutorial creates a base from the interface language file', async () => {
  const g = galleryFixture(), copy = out();
  const { app, page } = await launchApp({ userDataDir: userData('en'), env: { BASECRAFT_TEMPLATES_DIR: g.dir, BASECRAFT_E2E_SAVE_PATH: copy } });
  try {
    await page.getByTestId('bs-new').click();
    await expect(page.getByTestId('bs-template-tut1')).toContainText('Advanced queries');
    await page.getByTestId('bs-template-tut1').click();
    await expect(page.getByTestId('nav-pane')).toBeVisible();
    expect(statSync(copy).size).toBe(g.size);
    const bad = await page.evaluate(() => (window as unknown as { basecraft: { base: { createFromTemplate(p: string): Promise<unknown> } } }).basecraft.base.createFromTemplate('..\\..\\x').then(() => 'ok', (e: Error) => e.message));
    expect(bad).toMatch(/bc:invalidArgument/);
  } finally { await app.close(); }
});

test('a base created from a sample moves its dates to today (sample_built_day) and drops the key', async () => {
  const g = galleryFixture(), copy = out(), file = join(g.dir, 'en', 'Advanced queries.basecraft');
  const first = (p: string) => { const d = new DatabaseSync(p, { readOnly: true }); try { return d.prepare('SELECT OrderDate AS v FROM Orders ORDER BY rowid LIMIT 1').get() as { v: string }; } finally { d.close(); } };
  const before = first(file).v;
  const w = new DatabaseSync(file); w.prepare("INSERT INTO bc_meta (key, value) VALUES ('sample_built_day', '2020-01-01')").run(); w.close();
  const b = readFileSync(file), cat = JSON.parse(readFileSync(join(g.dir, 'catalog.json'), 'utf8')) as { id: string; files: { en: { size: number; sha256: string } } }[];
  cat[0]!.files.en = { ...cat[0]!.files.en, size: b.length, sha256: createHash('sha256').update(b).digest('hex') };
  writeFileSync(join(g.dir, 'catalog.json'), JSON.stringify(cat));
  const { app, page } = await launchApp({ userDataDir: userData('en'), env: { BASECRAFT_TEMPLATES_DIR: g.dir, BASECRAFT_E2E_SAVE_PATH: copy } });
  try {
    await page.getByTestId('bs-new').click();
    await page.getByTestId('bs-template-tut1').click();
    await expect(page.getByTestId('nav-pane')).toBeVisible();
    const days = Math.round((Date.parse(first(copy).v.slice(0, 10)) - Date.parse(before.slice(0, 10))) / 86_400_000);
    expect(days).toBeGreaterThan(2000);   // 2020-01-01 to today
    const d = new DatabaseSync(copy, { readOnly: true });
    expect(d.prepare("SELECT count(*) AS c FROM bc_meta WHERE key = 'sample_built_day'").get()).toEqual({ c: 0 });
    d.close();
  } finally { await app.close(); }
});

test('a template is downloaded once (checked), kept in the user data folder, then opened; the second time no request is made', async () => {
  const g = galleryFixture(), srv = await releaseServer(300), ud = userData('en');
  const env = { BASECRAFT_TEMPLATES_DIR: g.dir, BASECRAFT_TEMPLATES_URL: srv.url };
  try {
    const copy = out();
    const a = await launchApp({ userDataDir: ud, env: { ...env, BASECRAFT_E2E_SAVE_PATH: copy } });
    try {
      await a.page.getByTestId('bs-new').click();
      await a.page.getByTestId('bs-template-dl1').click();
      await expect(a.page.getByTestId('bs-progress-dl1')).toBeVisible();   // while the server holds the end of the file
      await expect(a.page.getByTestId('nav-pane')).toBeVisible();
      expect(statSync(copy).size).toBe(g.size);
      expect(srv.hits).toEqual([`/v${VERSION}/template-dl1-en.basecraft`]);
      expect(existsSync(join(ud, 'templates', VERSION, 'en', 'template-dl1-en.basecraft'))).toBe(true);
    } finally { await a.app.close(); }
    const b = await launchApp({ userDataDir: ud, env: { ...env, BASECRAFT_E2E_SAVE_PATH: out() } });
    try {
      await b.page.getByTestId('bs-new').click();
      await expect(b.page.getByTestId('bs-template-dl1')).toBeVisible();
      await expect(b.page.getByTestId('bs-download-dl1')).toHaveCount(0);   // already on this computer
      await b.page.getByTestId('bs-template-dl1').click();
      await expect(b.page.getByTestId('nav-pane')).toBeVisible();
      expect(srv.hits.length).toBe(1);
    } finally { await b.app.close(); }
  } finally { srv.close(); }
});

test('a download that cannot be done shows a clear message and keeps nothing; a click while it runs cancels it', async () => {
  const g = galleryFixture(), srv = await releaseServer(60_000), ud = userData('en');
  const a = await launchApp({ userDataDir: ud, env: { BASECRAFT_TEMPLATES_DIR: g.dir, BASECRAFT_TEMPLATES_URL: srv.url } });
  try {
    await a.page.getByTestId('bs-new').click();
    await a.page.getByTestId('bs-template-dl1').click();
    await expect(a.page.getByTestId('bs-progress-dl1')).toBeVisible();
    await a.page.getByTestId('bs-template-dl1').click();   // cancel
    await expect(a.page.getByTestId('bs-progress-dl1')).toHaveCount(0);
    await expect(a.page.getByTestId('bs-download-dl1')).toBeVisible();
    expect(existsSync(join(ud, 'templates', VERSION, 'en', 'template-dl1-en.basecraft'))).toBe(false);
  } finally { srv.close(); await a.app.close(); }
  const off = await launchApp({ userDataDir: ud, env: { BASECRAFT_TEMPLATES_DIR: g.dir, BASECRAFT_TEMPLATES_URL: 'http://127.0.0.1:1' } });
  try {
    await off.page.getByTestId('bs-new').click();
    await off.page.getByTestId('bs-template-dl1').click();
    await expect(off.page.getByText(/could not be downloaded/)).toBeVisible();
  } finally { await off.app.close(); }
});

test('two bases made from the same template get different db_uuid values', async () => {
  const g = galleryFixture(), uuid = (p: string) => { const d = new DatabaseSync(p, { readOnly: true }); try { return (d.prepare("SELECT value FROM bc_meta WHERE key = 'db_uuid'").get() as { value: string }).value; } finally { d.close(); } };
  const made: string[] = [];
  for (let i = 0; i < 2; i++) {
    const copy = out();
    const { app, page } = await launchApp({ userDataDir: userData('en'), env: { BASECRAFT_TEMPLATES_DIR: g.dir, BASECRAFT_E2E_SAVE_PATH: copy } });
    try { await page.getByTestId('bs-new').click(); await page.getByTestId('bs-template-tpl1').click(); await expect(page.getByTestId('nav-pane')).toBeVisible(); } finally { await app.close(); }
    made.push(uuid(copy));
  }
  expect(made[0]).toBeTruthy(); expect(made[0]).not.toBe(made[1]);
  expect(uuid(join(g.dir, 'en', 'Pantry.basecraft'))).not.toBe(made[0]);
});
