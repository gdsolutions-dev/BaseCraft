// A Hyperlink field in a datasheet: the cell shows the display text; a click on the current cell asks before opening the address; F2 edits the stored string.
import { test, expect } from '@playwright/test';
import { createTable } from '../../src/main/db/schema';
import { insertRow } from '../../src/main/db/write-layer';
import { localeInfo } from '../../src/shared/locale-format';
import { f, t } from '../../src/shared/test-fixtures';
import { colLeft, inFile, launchApp, seedBase } from './helpers';

const HEADER = 34, ROW = 30;
const sites = t('Sites', [f('N°', 'autoNumber', { primaryKey: true }), f('Site', 'hyperlink')]);

test('Hyperlink datasheet cell: a second click asks before opening, F2 edits the whole value, typed www gets http://', async () => {
  const base = await seedBase('hyperlink-field', async (db) => {
    createTable(db, sites);
    for (const r of [{ Site: 'Home#https://example.com/docs#top#tip' }, { Site: '' }]) {
      const x = await insertRow(db, sites, r, localeInfo('en-US'));
      if (!x.ok) throw new Error(JSON.stringify(x));
    }
  });
  const { app, page } = await launchApp({ args: [base] });
  try {
    await page.getByTestId('nav-item-Sites').dblclick();
    const sheet = page.locator('[data-testid="datasheet"]:visible');
    const canvas = sheet.getByTestId('data-grid-canvas');
    await expect(canvas).toBeVisible();
    const b = (await canvas.boundingBox())!;
    const click = (r: number) => page.mouse.click(b.x + colLeft(1) + 30, b.y + HEADER + r * ROW + ROW / 2);
    const modal = page.getByTestId('modal');
    await click(0);
    await expect(modal).toHaveCount(0);   // the first click only selects
    await click(0);
    await expect(modal).toContainText('https://example.com/docs#top');
    await page.getByTestId('modal-btn-no').click();
    await expect(modal).toHaveCount(0);
    await page.keyboard.press('F2');
    await expect(page.locator('#portal textarea')).toHaveValue('Home#https://example.com/docs#top#tip');
    await page.keyboard.press('Escape');
    await click(1);
    await page.keyboard.type('www.example.org', { delay: 20 });
    await page.keyboard.press('Shift+Enter');
    await expect.poll(() => inFile<{ Site: string }>(base, 'SELECT Site FROM Sites ORDER BY "N°"')[1]?.Site, { timeout: 10_000 }).toBe('http://www.example.org');
    // Ctrl+K: the Edit Hyperlink dialog; OK stores the four parts
    await page.keyboard.press('Control+k');   // the cell saved above is still the current one
    await expect(page.getByTestId('hyperlink-dialog')).toBeVisible();
    await expect(page.getByTestId('hyperlink-address')).toHaveValue('http://www.example.org');
    await page.getByTestId('hyperlink-text').fill('Example');
    await page.getByTestId('hyperlink-tip').fill('A tip');
    await page.getByTestId('hyperlink-ok').click();
    await page.keyboard.press('Shift+Enter');   // saves the record
    await expect.poll(() => inFile<{ Site: string }>(base, 'SELECT Site FROM Sites ORDER BY "N°"')[1]?.Site, { timeout: 10_000 }).toBe('Example#http://www.example.org##A tip');
    // right-click > Hyperlink > Remove Hyperlink empties the cell
    await page.mouse.click(b.x + colLeft(1) + 30, b.y + HEADER + 1 * ROW + ROW / 2, { button: 'right' });
    await page.getByTestId('cell-menu-hyperlink').click();
    await page.getByTestId('cell-menu-hyperlink-hyperlinkRemove').click();
    await page.keyboard.press('Shift+Enter');
    await expect.poll(() => inFile<{ Site: string | null }>(base, 'SELECT Site FROM Sites ORDER BY "N°"')[1]?.Site, { timeout: 10_000 }).toBeNull();
  } finally { await app.close(); }
});
