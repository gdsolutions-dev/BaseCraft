import { test, expect as baseExpect, type Page } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import { saveObject } from '../../src/main/db/objects';
import { instantReport } from '../../src/shared/report/instant';
import { defaultProps } from '../../src/shared/field-types';
import fr from '../../src/shared/i18n/fr.json';
import { launchApp, seedBase } from './helpers';

// A long source: page 1 comes from its first rows, the rest is read behind; Cancel and the page limit keep the pages laid out.
const seed = (name: string, rows: number) => seedBase(name, (db) => {
  createTable(db, { name: 'Longue', fields: ['A', 'B', 'C'].map((n) => ({ name: n, props: defaultProps('shortText') })) });
  db.exec(`INSERT INTO "Longue" ("A", "B", "C") WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${rows}) SELECT 'a' || i, 'b' || i, 'c' || i FROM n`);
});
const cur = (page: Page) => page.locator('.doc:not([hidden])');
const expect = baseExpect.configure({ timeout: 20_000 });   // slower CI machines
/** Test-only hooks of the preview, set before the report opens (globals read only when set; each test launches its own app, so none outlives it):
 *  the background read waits for `release()`, so « during the read » is guaranteed, not raced; __BC_MAX_PAGES lowers the page limit. */
const hold = (page: Page) => page.evaluate(() => { (globalThis as { __BC_HOLD_READ?: Promise<void> }).__BC_HOLD_READ = new Promise<void>((r) => { (globalThis as { __bcRelease?: () => void }).__bcRelease = r; }); });
const release = (page: Page) => page.evaluate(() => (globalThis as { __bcRelease?: () => void }).__bcRelease?.());
const pagesOf = async (page: Page) => Number(/(\d+)$/.exec(await cur(page).getByTestId('preview-page-of').innerText())?.[1] ?? 0);
async function createReport(page: Page) {
  await page.getByTestId('nav-item-Longue').click();
  await page.getByTestId('ribbon-tab-create').click();
  await page.getByTestId('cmd-createReport').click();
}

test('Cancel while the pages are laid out keeps them, marked cancelled; print is off until the layout ends', async () => {
  const { app, page } = await launchApp({ args: [seed('lazy-cancel', 2000)], env: { BASECRAFT_REGION: 'fr-FR' } });
  try {
    await hold(page);
    await createReport(page);
    await expect(cur(page).getByTestId('preview-laying-out')).toBeVisible();
    await expect(cur(page).locator('.bc-page').first()).toBeVisible();   // page 1 is there while the layout goes on
    await expect(cur(page).getByTestId('preview-page-of')).toHaveText(/mise en forme/);
    await page.getByTestId('ribbon-tab-printPreview').click();
    await expect(page.getByTestId('cmd-print')).toBeDisabled();
    await cur(page).getByTestId('report-cancel').click();
    await expect(cur(page).getByTestId('preview-stopped')).toHaveText(fr.report.cancelled);
    await expect(cur(page).getByTestId('report-cancel')).toHaveCount(0);
    await expect(cur(page).locator('.bc-page').first()).toBeVisible();   // the pages laid out stay
    await expect(page.getByTestId('cmd-print')).toBeDisabled();   // still partial
    await expect(page.getByTestId('cmd-exportPdf')).toBeDisabled();   // the shell would export the Navigation Pane's selection
    await expect(cur(page).getByTestId('preview-page-of')).not.toHaveText(/mise en forme/);
  } finally {
    await app.close();
  }
});

test('a report past the page limit stops on its first pages with a message (the background read is aborted)', async () => {
  const { app, page } = await launchApp({ args: [seed('lazy-limit', 3000)], env: { BASECRAFT_REGION: 'fr-FR' } });
  try {
    await page.evaluate(() => { (globalThis as { __BC_MAX_PAGES?: number }).__BC_MAX_PAGES = 30; });   // the limit, lowered: the 400 first rows make ~10 pages, the 3,000 rows ~75
    await createReport(page);
    await expect(cur(page).getByTestId('preview-stopped')).toHaveText(fr.report.firstPagesOnly);
    await expect(cur(page).locator('.bc-page').first()).toBeVisible();
    await expect(cur(page).getByTestId('report-cancel')).toHaveCount(0);
    await page.getByTestId('ribbon-tab-printPreview').click();
    await expect(page.getByTestId('cmd-print')).toBeDisabled();
    await expect(page.getByTestId('cmd-exportPdf')).toBeDisabled();
  } finally {
    await app.close();
  }
});

test('a short source is read whole: no head path, the final count replaces the provisional one', async () => {
  const { app, page } = await launchApp({ args: [seed('lazy-short', 300)], env: { BASECRAFT_REGION: 'fr-FR' } });
  try {
    await createReport(page);
    await expect(cur(page).getByTestId('preview-page-of')).toHaveText(/^Page 1 sur \d+$/);
    await expect(cur(page).getByTestId('preview-stopped')).toHaveCount(0);
    await expect(cur(page).locator('.bc-page').first()).not.toContainText('sur ?');
    await page.getByTestId('ribbon-tab-printPreview').click();
    await expect(page.getByTestId('cmd-print')).toBeEnabled();
  } finally {
    await app.close();
  }
});

test('a page setup change during the background read lays out the whole source, never the first rows as final', async () => {
  test.setTimeout(90_000);
  const { app, page } = await launchApp({ args: [seed('lazy-orient', 2000)], env: { BASECRAFT_REGION: 'fr-FR' } });
  try {
    await hold(page);
    await createReport(page);
    await expect(cur(page).getByTestId('preview-laying-out')).toBeVisible();
    await page.getByTestId('ribbon-tab-printPreview').click();
    await page.getByTestId('cmd-pageSetupDialog').click();
    await page.getByTestId('page-setup-tab-page').click();
    await page.getByTestId('page-setup-landscape').check();
    await page.getByTestId('modal-btn-ok').click();
    await expect(cur(page).getByTestId('preview-laying-out')).toBeVisible();   // still the head: nothing final yet
    await expect(page.getByTestId('cmd-print')).toBeDisabled();
    await release(page);
    // the 400 first rows are about 10 pages: the final count holds the 2,000 rows
    await expect(cur(page).getByTestId('preview-page-of')).toHaveText(/^Page 1 sur \d+$/);
    await expect.poll(() => pagesOf(page)).toBeGreaterThan(30);
    await expect(cur(page).getByTestId('preview-stopped')).toHaveCount(0);
    await expect(page.getByTestId('cmd-print')).toBeEnabled();
    await expect(page.getByTestId('cmd-exportPdf')).toBeEnabled();
  } finally {
    await app.close();
  }
});

const paramBase = (name: string) => seedBase(name, (db) => {
    createTable(db, { name: 'Longue', fields: ['A', 'B', 'C'].map((n) => ({ name: n, props: defaultProps('shortText') })) });
    db.exec(`INSERT INTO "Longue" ("A", "B", "C") WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 2000) SELECT 'a' || i, 'b' || i, 'c' || i FROM n`);
    saveObject(db, 'query', 'QL', { formatVersion: '1.0', sql: 'PARAMETERS [Valeur] Text; SELECT * FROM Longue WHERE A <> [Valeur];' }, null);
    const info = { updatable: false, parameters: [], fields: ['A', 'B', 'C'].map((n) => ({ name: n, type: 'shortText' as const, props: defaultProps('shortText') })) };
    const doc = instantReport({ kind: 'query', name: 'QL' }, info, { lang: 'fr' });
    saveObject(db, 'report', 'RL', { ...doc, props: { ...doc.props, OnLoad: { embedded: { formatVersion: '1.0', items: [{ k: 'action', action: 'MessageBox', args: { Message: 'Charge' } }] } } } }, null);
  });

test('a layout-only change during the background read asks no parameter again and fires On Load once', async () => {
  test.setTimeout(90_000);
  const base = paramBase('lazy-param');
  const { app, page } = await launchApp({ args: [base], env: { BASECRAFT_REGION: 'fr-FR' } });
  try {
    await hold(page);
    await page.getByTestId('nav-group-report').getByTestId('nav-item-report-RL').dblclick();
    await expect(page.getByTestId('modal')).toContainText(fr.query.param.title);   // the only prompt
    await page.getByTestId('modal-input').fill('zzz');
    await page.getByTestId('modal-btn-ok').click();
    await expect(page.getByTestId('macro-msgbox-text')).toHaveText('Charge');   // On Load, once
    await page.getByTestId('macro-msgbox-ok').click();
    await expect(cur(page).getByTestId('preview-laying-out')).toBeVisible();
    await page.getByTestId('cmd-pageSetupDialog').click();
    await page.getByTestId('page-setup-tab-page').click();
    await page.getByTestId('page-setup-landscape').check();
    await page.getByTestId('modal-btn-ok').click();   // a layout-only run: no prompt, no On Load
    await release(page);
    await expect(cur(page).getByTestId('preview-page-of')).toHaveText(/^Page 1 sur \d+$/);
    await expect.poll(() => pagesOf(page)).toBeGreaterThan(30);
    await expect(page.getByTestId('modal')).toHaveCount(0);
    await expect(page.getByTestId('macro-msgbox')).toHaveCount(0);
    await expect(page.getByTestId('cmd-print')).toBeEnabled();
  } finally {
    await app.close();
  }
});

test('Refresh cancelled at its prompt during the read resumes the layout; a tab closed over the On Load window stops the read', async () => {
  test.setTimeout(90_000);
  const { app, page } = await launchApp({ args: [paramBase('lazy-refresh')], env: { BASECRAFT_REGION: 'fr-FR' } });
  try {
    const open = () => page.getByTestId('nav-group-report').getByTestId('nav-item-report-RL').dblclick();
    await hold(page);
    await open();
    await page.getByTestId('modal-input').fill('zzz');
    await page.getByTestId('modal-btn-ok').click();
    await page.getByTestId('macro-msgbox-ok').click();   // On Load
    await expect(cur(page).getByTestId('preview-laying-out')).toBeVisible();
    await page.keyboard.press('Shift+F9');
    await expect(page.getByTestId('modal')).toContainText(fr.query.param.title);
    await page.getByTestId('modal-btn-cancel').click();   // the refresh is given up
    await expect(page.getByTestId('modal')).toHaveCount(0);
    await release(page);
    await expect(cur(page).getByTestId('preview-page-of')).toHaveText(/^Page 1 sur \d+$/);   // the read went on and was laid out
    await expect.poll(() => pagesOf(page)).toBeGreaterThan(15);
    await expect(page.getByTestId('cmd-print')).toBeEnabled();
    await expect(page.getByTestId('macro-msgbox')).toHaveCount(0);   // no second On Load
    // closed over the On Load window: nothing is left reading, and the report opens again normally
    await page.getByTestId('doc-tab-close-report-RL').click();
    await open();
    await page.getByTestId('modal-input').fill('zzz');
    await page.getByTestId('modal-btn-ok').click();
    await expect(page.getByTestId('macro-msgbox')).toBeVisible();
    await page.getByTestId('doc-tab-close-report-RL').dispatchEvent('click');
    await page.getByTestId('macro-msgbox-ok').click();   // the message box a closed run leaves is answered
    await expect(page.getByTestId('doc-tab-report-RL')).toHaveCount(0);
    await open();
    await page.getByTestId('modal-input').fill('zzz');
    await page.getByTestId('modal-btn-ok').click();
    await page.getByTestId('macro-msgbox-ok').click();
    await expect(cur(page).getByTestId('preview-page-of')).toHaveText(/^Page 1 sur \d+$/);
  } finally {
    await app.close();
  }
});
