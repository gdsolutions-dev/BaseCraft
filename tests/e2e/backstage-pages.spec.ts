// The File tab's Home, New, Open and Print pages (as Access's): template tiles, the grouped Open list with pin, search and folders, Print by document kind.
import { test, expect } from '@playwright/test';
import { existsSync, mkdirSync, mkdtempSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { acquireLock } from '../../src/main/db/lock';
import { createTable } from '../../src/main/db/schema';
import { clients } from '../../src/shared/test-fixtures';
import { galleryFixture } from './gallery-fixture';
import { launchApp, seedBase, seedForm, seedReportsE2E } from './helpers';

const days = (n: number) => Date.now() - n * 86_400_000;
/** A recent-files list with files of known ages in two folders, and one that is gone. */
function seedRecents() {
  const root = mkdtempSync(join(tmpdir(), 'basecraft-recents-')), a = join(root, 'alpha'), b = join(root, 'beta');
  mkdirSync(a); mkdirSync(b);
  const make = (dir: string, name: string, age: number) => { const p = join(dir, name); writeFileSync(p, ''); utimesSync(p, new Date(days(age)), new Date(days(age))); return p; };
  const files = [make(a, 'Today.basecraft', 0), make(a, 'Old.basecraft', 60), make(b, 'Other.basecraft', 40), join(b, 'Gone.basecraft')];
  const userData = mkdtempSync(join(tmpdir(), 'basecraft-ud-'));
  writeFileSync(join(userData, 'settings.json'), JSON.stringify({ recentFiles: files, recentCount: 3 }));
  return { files, userData, a, b };
}

test('Home: the New tiles (blank, samples) and a short recent list that leads to the Open page', async () => {
  const r = seedRecents();
  const { app, page } = await launchApp({ userDataDir: r.userData, env: { BASECRAFT_TEMPLATES_DIR: galleryFixture().dir } });
  try {
    await expect(page.getByTestId('home-page')).toBeVisible();
    await expect(page.getByTestId('bs-new-blank')).toBeVisible();
    await expect(page.getByTestId('bs-template-tut1')).toBeVisible();
    await expect(page.locator('[data-testid^="bs-recent-"]')).toHaveCount(3);   // recentCount
    await page.getByTestId('bs-more-databases').click();
    await expect(page.getByTestId('open-page')).toBeVisible();
    await expect(page.getByTestId('bs-open')).toHaveAttribute('aria-current', 'true');
  } finally { await app.close(); }
});

test('New: the blank tile creates a base, a sample tile saves a copy where the user chooses and opens it', async () => {
  const blank = join(mkdtempSync(join(tmpdir(), 'basecraft-new-')), 'Vide.basecraft');
  const a = await launchApp({ env: { BASECRAFT_E2E_SAVE_PATH: blank } });
  try {
    await a.page.getByTestId('bs-new').click();
    await expect(a.page.getByTestId('new-page')).toBeVisible();
    await a.page.getByTestId('bs-new-blank').click();
    await expect(a.page.getByTestId('nav-pane')).toBeVisible();
    expect(existsSync(blank)).toBe(true);
  } finally { await a.app.close(); }
  const copy = join(mkdtempSync(join(tmpdir(), 'basecraft-tpl-')), 'MaCopie.basecraft');
  const b = await launchApp({ env: { BASECRAFT_E2E_SAVE_PATH: copy, BASECRAFT_TEMPLATES_DIR: galleryFixture().dir } });
  try {
    await b.page.getByTestId('bs-new').click();
    await b.page.getByTestId('bs-template-tut1').click();
    await expect(b.page.getByTestId('nav-pane')).toBeVisible();
    expect(statSync(copy).size).toBeGreaterThan(10_000);
    expect(b.page.url()).not.toContain('samples');
    expect(await b.page.evaluate(() => (window as unknown as { basecraft: { base: { state(): Promise<{ path: string }> } } }).basecraft.base.state().then((s) => s.path))).toBe(copy);
    // the main process refuses a path that is not one of its templates
    const bad = await b.page.evaluate(() => (window as unknown as { basecraft: { base: { createFromTemplate(p: string): Promise<unknown> } } }).basecraft.base.createFromTemplate('C:\\Windows\\notepad.exe').then(() => 'ok', (e: Error) => e.message));
    expect(bad).toMatch(/bc:invalidArgument/);
  } finally { await b.app.close(); }
});

test('New: a sample is never copied over a base another BaseCraft has open, nor over the open base', async () => {
  const held = seedBase('modele-occupe', (db) => createTable(db, clients));
  const lock = acquireLock(held, 'someone-else');
  expect(lock.status).toBe('acquired');
  const before = statSync(held).size;
  const { app, page } = await launchApp({ env: { BASECRAFT_E2E_SAVE_PATH: held, BASECRAFT_TEMPLATES_DIR: galleryFixture().dir } });
  try {
    const run = () => page.evaluate(async () => { const b = (window as unknown as { basecraft: { app: { templates(): Promise<{ id: string }[]> }; base: { createFromTemplate(p: string): Promise<unknown> } } }).basecraft; return b.base.createFromTemplate((await b.app.templates())[0]!.id).then(() => 'ok', (e: Error) => e.message); });
    expect(await run()).toMatch(/bc:targetInUse/);
    expect(statSync(held).size).toBe(before);
  } finally { if (lock.status === 'acquired') lock.lock.release(); await app.close(); }
});

test('Open: groups, pin, search, the Folders tab and Browse', async () => {
  const r = seedRecents();
  const target = seedBase('ouvrir-parcourir', (db) => createTable(db, clients));
  const { app, page } = await launchApp({ userDataDir: r.userData, env: { BASECRAFT_E2E_OPEN_PATH: target } });
  try {
    await page.getByTestId('bs-open').click();
    await expect(page.getByTestId('open-page')).toBeVisible();
    await expect(page.getByTestId('bs-open-group-today')).toContainText('Today.basecraft');
    await expect(page.getByTestId('bs-open-group-older')).toContainText('Old.basecraft');
    await expect(page.getByTestId('bs-open-group-older')).toContainText('Gone.basecraft');   // a missing file stays in the list, with no date
    await expect(page.getByTestId('bs-open-group-pinned')).toHaveCount(0);
    // pin the third file: its own group, first
    await page.getByTestId('bs-pin-2').click();
    await expect(page.getByTestId('bs-open-group-pinned')).toContainText('Other.basecraft');
    await expect(page.getByTestId('bs-open-group-pinned')).toBeVisible();
    // search by name
    await page.getByTestId('bs-open-search').fill('old');
    await expect(page.getByTestId('bs-open-recent-1')).toBeVisible();
    await expect(page.getByTestId('bs-open-group-today')).toHaveCount(0);
    await page.getByTestId('bs-open-search').fill('');
    // folders: the two parent folders, once each
    await page.getByTestId('bs-open-tab-folders').click();
    await expect(page.getByTestId('bs-open-folder')).toHaveCount(2);
    await page.getByTestId('bs-open-tab-files').click();
    // remove from list drops the file (and its pin)
    await page.getByTestId('bs-remove-recent-2').click();
    await expect(page.getByTestId('bs-open-group-pinned')).toHaveCount(0);
    // Browse runs the open dialog
    await page.getByTestId('bs-open-browse').click();
    await expect(page.getByTestId('nav-pane')).toBeVisible();
  } finally { await app.close(); }
});

test('Print: the three commands are on for a report and a form, off for a table', async () => {
  const path = seedBase('imprimer', (db) => {
    seedReportsE2E(db);
    seedForm(db, 'F', {
      formatVersion: '1.0' as const, recordSource: { kind: 'table' as const, name: 'Factures' }, props: { Width: 6000 },
      sections: [{ kind: 'formHeader' as const, height: 0, props: { Visible: false }, controls: [] }, { kind: 'detail' as const, height: 800, props: {}, controls: [{ kind: 'textBox' as const, name: 'T', left: 100, top: 100, width: 2000, height: 340, props: {} }] },
        { kind: 'formFooter' as const, height: 0, props: { Visible: false }, controls: [] }],
    });
  });
  const { app, page } = await launchApp({ args: [path] });
  const printPage = async () => { await page.getByTestId('ribbon-tab-file').click(); await page.getByTestId('bs-print').click(); await expect(page.getByTestId('print-page')).toBeVisible(); };
  try {
    await expect(page.getByTestId('nav-pane')).toBeVisible();
    // a table: nothing to print
    await page.getByTestId('nav-item-Factures').dblclick();
    await printPage();
    for (const c of ['quick', 'print', 'preview']) await expect(page.getByTestId(`bs-print-${c}`)).toBeDisabled();
    await page.getByTestId('bs-back').click();
    // a form in Form view: Quick Print and Print, no preview
    await page.getByTestId('nav-item-form-F').dblclick();
    await printPage();
    await expect(page.getByTestId('bs-print-quick')).toBeEnabled();
    await expect(page.getByTestId('bs-print-print')).toBeEnabled();
    await expect(page.getByTestId('bs-print-preview')).toBeDisabled();
    await page.getByTestId('bs-back').click();
    // a report: the three, and Print Preview closes the Backstage on the report's preview
    await page.getByTestId('nav-item-report-Factures par client').dblclick();
    await printPage();
    for (const c of ['quick', 'print', 'preview']) await expect(page.getByTestId(`bs-print-${c}`)).toBeEnabled();
    await page.getByTestId('bs-print-preview').click();
    await expect(page.getByTestId('backstage')).toBeHidden();
  } finally { await app.close(); }
});
